import test from 'node:test'
import assert from 'node:assert/strict'
import { URL } from 'node:url'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import { Miniflare } from 'miniflare'
import type { Profile, Snapshot, Ticket } from '../shared/protocol.ts'

async function localServer() {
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
  return new Miniflare({
    cf: false,
    workers: [
      {
        config: {
          name: 'guest-test',
          compatibilityDate: '2026-12-17',
          manifest: { mainModule: 'server/index.ts', modules },
          env: {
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
      const mf = await localServer()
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
