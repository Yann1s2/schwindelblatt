import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { URL } from 'node:url'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import { Miniflare, type Request, Response } from 'miniflare'
import type { Profile, Snapshot, Ticket } from '../shared/protocol.ts'

async function localServer(t: TestContext, mockLuna?: (request: Request) => Promise<Response>) {
  const modules: Record<string, { type: 'esm'; contents: string }> = {}
  for (const path of [
    'server/index',
    'server/accounts',
    'server/deck',
    'server/room',
    'server/game',
    'server/draw',
    'server/questions',
    'server/luna',
    'shared/protocol',
    'shared/spelling',
  ]) {
    const source = await readFile(new URL('../' + path + '.ts', import.meta.url), 'utf8')
    modules[path + '.ts'] = { type: 'esm', contents: stripTypeScriptTypes(source) }
  }
  const durable = (exportName: string) => ({
    type: 'durable-object' as const,
    worker: 'guest-test',
    exportName,
  })
  const rate = (namespace: string) => ({
    type: 'rate-limit' as const,
    namespace,
    simple: { limit: 1000, period: 60 as const },
  })
  const mf = new Miniflare({
    cf: false,
    workers: [
      {
        dev: {
          outboundService: {
            type: 'fetcher',
            handler: mockLuna ?? (() => new Response(null, { status: 503 })),
          },
        },
        config: {
          name: 'guest-test',
          compatibilityDate: '2026-12-17',
          manifest: { mainModule: 'server/index.ts', modules },
          env: {
            OPENAI_API_KEY: { type: 'text', value: mockLuna ? 'local-only' : '' },
            AI_CHECKS_PER_DAY: { type: 'text', value: '4' },
            ROOM: durable('Room'),
            ACCOUNTS: durable('Accounts'),
            EDITOR: durable('Editor'),
            LIMIT: rate('1'),
            LOGIN_LIMIT: rate('2'),
          },
          exports: {
            Room: { type: 'durable-object', storage: 'sqlite' },
            Accounts: { type: 'durable-object', storage: 'sqlite' },
            Editor: { type: 'durable-object', storage: 'sqlite' },
          },
        },
      },
    ],
  })
  t.after(() => mf.dispose())
  function browser() {
    let cookie = ''
    return {
      async post<T extends keyof Reply>(path: T, body: object = {}, status = 200): Promise<Reply[T]> {
        const res = await mf.dispatchFetch('https://game.local/api/' + path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cookie },
          body: JSON.stringify(body),
        })
        const result = (await res.json()) as Reply[T]
        assert.equal(res.status, status, path + ' ' + String((result as { error?: string })?.error ?? ''))
        const value = res.headers.get('Set-Cookie')
        if (value) {
          assert.match(value, /HttpOnly/)
          assert.match(value, /Secure/)
          if (value.startsWith('sb_guest=')) assert.match(value, /Max-Age=97200/)
          cookie = value.split(';')[0]
        }
        return result
      },
      get cookie() {
        return cookie
      },
    }
  }
  async function connect(ticket: Ticket) {
    const res = await mf.dispatchFetch('https://game.local/api/room/' + ticket.code, {
      headers: { Upgrade: 'websocket' },
    })
    const socket = res.webSocket!
    assert.ok(socket)
    const updates: Snapshot[] = []
    const errors: string[] = []
    socket.addEventListener('message', (e) => {
      const msg = JSON.parse(String(e.data))
      if (msg.type === 'state') updates.push(msg.state)
      if (msg.type === 'error') errors.push(msg.error)
    })
    socket.accept()
    const send = (type: string, payload = {}) => socket.send(JSON.stringify({ type, ...payload }))
    const waitFor = async (condition: (s: Snapshot) => boolean) => {
      for (let i = 0; i < 200; i++) {
        if (errors.length) throw new Error(errors[0])
        const latest = updates.at(-1)
        if (latest && condition(latest)) return latest
        await new Promise((resolve) => setTimeout(resolve, 10))
      }
      throw new Error('Zustand nicht erreicht')
    }
    send('hello', { secret: ticket.secret })
    await waitFor(() => true)
    return { send, waitFor, close: () => socket.close(1000) }
  }
  return { browser, connect }
}

type Reply = {
  session: { profile: Profile | null; guest: { playedToday: boolean; name?: string; todayRoom?: string } }
  create: Ticket
  join: Ticket
  register: Profile
  profile: Profile | null
  friend: Profile
}

for (const signedIn of [false, true])
  test(
    signedIn
      ? 'Tagespartie mit Konten und Gästen am selben Tisch'
      : 'Tagespartie ohne Konten und mit Gast-Wiederaufnahme',
    async (t) => {
      const { browser, connect } = await localServer(t)
      const a = browser(),
        b = browser(),
        c = browser(),
        d = browser()
      assert.deepEqual((await a.post('session')).guest, { playedToday: false })
      await a.post('create', { mode: 'party', name: 'A' })
      await a.post('create', { mode: 'daily' }, 400)
      assert.equal(a.cookie, '')
      const ticket = await a.post('create', { mode: 'daily', name: 'Freya' })
      assert.match(a.cookie, /^sb_guest=/)
      assert.equal(await a.post('profile'), null)
      await a.post('friend', { name: 'Freya' }, 400)
      assert.deepEqual((await a.post('session')).guest, { playedToday: false })
      if (signedIn) {
        const registered = await b.post('register', { name: 'Freya', password: 'Test-Secret-77' })
        assert.equal(registered.name, 'Freya')
        await b.post('join', { code: ticket.code }, 400)
        await c.post('register', { name: 'Mia', password: 'Test-Secret-78' })
      }
      const ticketC = await c.post('join', { code: ticket.code, name: 'Mia' })
      const ticketD = await d.post('join', { code: ticket.code, name: 'Neo' })
      if (signedIn) await c.post('friend', { name: 'Neo' }, 400)
      const peers = await Promise.all([ticket, ticketC, ticketD].map(connect))
      try {
        const lobby = await peers[0].waitFor((s) => s.members.filter((m) => m.online).length === 3)
        assert.equal(JSON.stringify(lobby).includes(a.cookie.split('=')[1]), false)
        peers[0].send('start')
        const bluffs = ['Ein fliegender Kaffeefilter', 'Eine Eisbärenrakete', 'Der Regenwurmkompass']
        for (let index = 0; index < 6; index++) {
          await Promise.all(
            peers.map(async (peer, i) => {
              const state = await peer.waitFor((s) => s.game?.index === index && s.game.phase === 'write')
              if (index === 0) assert.equal(state.game!.players[state.me].coins, 30)
              peer.send('lie', { text: bluffs[i], index })
            }),
          )
          if (index === 0) {
            assert.deepEqual((await a.post('session')).guest, {
              name: 'Freya',
              playedToday: true,
              todayRoom: ticket.code,
            })
            assert.deepEqual(await a.post('join', { code: ticket.code }), ticket)
            await a.post('create', { mode: 'daily', name: 'Another' }, 409)
            const session = await c.post('session')
            assert.equal((signedIn ? session.profile : session.guest)?.todayRoom, ticket.code)
          }
          await Promise.all(
            peers.map(async (peer) => {
              const state = await peer.waitFor((s) => s.game?.index === index && s.game.phase === 'vote')
              const truth = state.game!.options.find((o) => !bluffs.includes(o.text))!
              peer.send('vote', { index, stake: 0, optionId: truth.id })
              await peer.waitFor((s) => s.game?.index === index && s.game.phase === 'reveal')
            }),
          )
          peers[0].send('next', { index })
        }
        const final = await peers[0].waitFor((s) => s.game?.phase === 'end' && !!s.saved)
        assert.equal(final.game!.players[final.me].coins, 65)
        assert.deepEqual((await a.post('session')).guest, { name: 'Freya', playedToday: true })
        await a.post('join', { code: ticket.code }, 409)
        await d.post('create', { mode: 'daily', name: 'Andere' }, 409)
        assert.equal((await c.post('profile'))?.coins, signedIn ? 65 : undefined)
        assert.equal((await b.post('profile'))?.coins, signedIn ? 30 : undefined)
        assert.equal(await d.post('profile'), null)
      } finally {
        peers.forEach((p) => p.close())
      }
    },
  )

test('Identische Bluffs teilen eine Luna-Prüfung pro Runde und bleiben bis zur Abstimmung geheim', async (t) => {
  const typo = 'ein fliegender kaffeefillter'
  const corrected = 'Ein fliegender Kaffeefilter'
  const failed = 'eine unsichtbare maschiene!'
  const fallback = 'Eine unsichtbare Maschine'
  const calls: { Frage: string; Eingabe: string }[] = []
  const { browser, connect } = await localServer(t, async (request) => {
    assert.equal(request.url, 'https://api.openai.com/v1/responses')
    const { input } = (await request.json()) as { input: string }
    const data = JSON.parse(input)
    assert.deepEqual(Object.keys(data).sort(), ['Eingabe', 'Frage', 'Lösung', 'Varianten'])
    calls.push(data)
    if (data.Eingabe === failed) return new Response(null, { status: 503 })
    const text = JSON.stringify({ matches: false, text: corrected })
    return Response.json({ output: [{ content: [{ type: 'output_text', text }] }] })
  })
  const host = await browser().post('create', { mode: 'party', name: 'Freya', ai: false })
  const guest = (name: string) => browser().post('join', { code: host.code, name })
  const peers = await Promise.all([host, await guest('Mia'), await guest('Neo')].map(connect))
  try {
    peers[0].send('start')
    // Four checks cover six submissions, including a fresh review for the next question.
    for (const index of [0, 1]) {
      const phase = (name: string) => (s: Snapshot) => s.game?.index === index && s.game.phase === name
      await Promise.all(peers.map((p) => p.waitFor(phase('write'))))
      peers[0].send('lie', { text: typo, index })
      peers[1].send('lie', { text: typo, index })
      const waiting = await peers[2].waitFor(
        (s) => phase('write')(s) && Object.values(s.game!.players).filter((p) => p.done).length === 2,
      )
      assert.deepEqual(waiting.game!.options, [])
      assert.equal(waiting.game!.lie, undefined)
      assert.doesNotMatch(JSON.stringify(waiting), /ein fliegender kaffeefill?ter/i)
      peers[2].send('lie', { text: failed, index })
      const voting = await Promise.all(peers.map((p) => p.waitFor(phase('vote'))))
      assert.equal(calls.length, (index + 1) * 2)
      assert.deepEqual(
        calls.slice(-2).map((c) => [c.Frage, c.Eingabe]),
        [typo, failed].map((s) => [waiting.game!.question.prompt, s]),
      )
      for (const [i, state] of voting.entries()) {
        const game = state.game!
        assert.equal(game.lie, i === 2 ? fallback : corrected)
        assert.doesNotMatch(JSON.stringify(state), /kaffeefillter|maschiene/i)
        assert.ok(game.options.every((o) => !('truth' in o || 'authors' in o || 'voters' in o)))
        assert.deepEqual(
          game.options.filter((o) => o.text === corrected).map((o) => o.own),
          [i !== 2],
        )
        const target = game.options.find((o) => o.text === (i === 2 ? corrected : fallback))!
        peers[i].send('vote', { index, stake: 0, optionId: target.id })
      }
      const reveal = await peers[0].waitFor(phase('reveal'))
      const shared = reveal.game!.options.find((o) => o.text === corrected)!
      assert.deepEqual(shared.authors?.sort(), [voting[0].me, voting[1].me].sort())
      assert.deepEqual(shared.voters, [voting[2].me])
      if (index === 0) peers[0].send('next', { index })
    }
  } finally {
    peers.forEach((p) => p.close())
  }
})
