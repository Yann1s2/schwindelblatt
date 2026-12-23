// node scripts/smoke.mjs [https://…]
// Erstellt einen echten Raum. Bei aktiver KI können bis zu 18 Prüfungen anfallen.
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:8787').origin
const peers = []
const lies = ['Ein pensionierter Suppenwürfel', 'Ein fliegender Gartenzaun', 'Ein gläserner Mondkoffer']

async function post(path, body) {
  const response = await fetch(origin + '/api/' + path, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(path + ' fehlgeschlagen (' + response.status + ') ' + (data.error ?? ''))
  assert.ok(data.code && data.secret, 'Zugangsberechtigung fehlt')
  return data
}

function connect({ code, secret }) {
  const url = new URL('/api/room/' + code, origin)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  const ws = new WebSocket(url, { headers: { Origin: origin } })
  const peer = {
    ws,
    send(message) {
      ws.send(JSON.stringify(message))
    },
  }
  peers.push(peer)
  ws.onopen = () => peer.send({ type: 'hello', secret })
  ws.onmessage = (event) => {
    try {
      const message = JSON.parse(event.data)
      if (message.type === 'state') peer.state = message.state
      if (message.type === 'error') peer.error = new Error(message.error)
    } catch (error) {
      peer.error = error
    }
  }
  ws.onerror = () => {
    peer.error ??= new Error('Verbindungsfehler')
  }
  ws.onclose = (e) => {
    peer.error ??= new Error('Verbindung beendet (' + e.code + ')')
  }
  return peer
}

async function waitFor(label, condition, timeout = 25_000) {
  const deadline = Date.now() + timeout
  for (;;) {
    for (const peer of peers) if (peer.error) throw peer.error
    if (peers.every((p) => p.state && condition(p.state))) return
    if (Date.now() >= deadline) {
      const phases = peers.map((p) => p.state?.game?.phase ?? (p.state ? 'Lobby' : 'offline'))
      throw new Error(label + ' nicht erreicht. Stand der Geräte → ' + phases.join(', '))
    }
    await sleep(30)
  }
}

async function phase(name, index) {
  await waitFor(
    name + ' (Runde ' + (index + 1) + ')',
    (s) => s.game?.phase === name && s.game.index === index,
  )
  return peers.map((p) => p.state.game)
}

try {
  const ticket = await post('create', {
    mode: 'party',
    name: 'Test Ada',
    ai: false,
    categories: ['Tiere'],
    seen: [],
  })
  const host = connect(ticket)
  await waitFor('Gastgeber', (s) => s.me === s.host)
  for (const name of ['Test Ben', 'Test Cleo']) {
    connect(await post('join', { code: ticket.code, name, seen: [] }))
  }
  await waitFor('Lobby', (s) => !s.game && s.members.filter((m) => m.online).length === 3)
  const [ada, ben, cleo] = peers.map((p) => p.state.me)
  assert.equal(new Set([ada, ben, cleo]).size, 3)
  host.send({ type: 'start' })
  const seen = new Set()

  for (let index = 0; index < 6; index++) {
    const writing = await phase('write', index)
    const { question } = writing[0]
    assert.equal(question.category, 'Tiere')
    assert.ok(!seen.has(question.id), 'Frage wiederholt')
    seen.add(question.id)
    for (const g of writing) {
      assert.deepEqual(g.question, question)
      assert.deepEqual(g.options, [])
      assert.deepEqual(Object.keys(g.question).sort(), ['category', 'id', 'prompt'])
      assert.equal(g.explanation, undefined)
      assert.equal(g.results, undefined)
    }
    for (const [i, p] of peers.entries()) p.send({ type: 'lie', index, text: lies[i] })

    const voting = await phase('vote', index)
    for (const [i, g] of voting.entries()) {
      assert.equal(g.lie, lies[i])
      assert.equal(g.options.length, 4)
      assert.deepEqual(
        g.options.filter((o) => o.own).map((o) => o.text),
        [lies[i]],
      )
      for (const option of g.options) assert.deepEqual(Object.keys(option).sort(), ['id', 'own', 'text'])
    }
    // Drei Testlügen und genau eine weitere Option. Keine Kenntnis des Fragenkatalogs nötig.
    for (const [i, p] of peers.entries()) {
      const option = voting[i].options.find((o) => (i === 0 ? !lies.includes(o.text) : o.text === lies[0]))
      assert.ok(option && !option.own)
      p.send({ type: 'vote', index, optionId: option.id, stake: [5, 2, 0][i] })
    }
    const revealed = await phase('reveal', index)
    for (const g of revealed) {
      assert.ok(g.explanation)
      assert.equal(g.options.filter((o) => o.truth).length, 1)
      assert.deepEqual(g.options.find((o) => o.truth).voters, [ada])
      assert.deepEqual(new Set(g.options.find((o) => o.text === lies[0]).voters), new Set([ben, cleo]))
      assert.deepEqual(g.results[ada], { points: 11, delta: 16, stake: 5, hit: true, fooled: 2 })
      assert.equal(g.players[ada].points, (index + 1) * 11)
      assert.equal(g.players[ben].coins, 30 - (index + 1) * 2)
      assert.equal(g.players[cleo].coins, 30)
    }
    console.log('Runde', index + 1, 'von 6 bestanden')
    host.send({ type: 'next', index })
  }

  for (const g of await phase('end', 5)) {
    assert.equal(g.players[ada].coins, 126)
    assert.equal(g.players[ada].hits, 6)
    assert.equal(g.players[ada].fooled, 12)
  }
  host.send({ type: 'again' })
  await waitFor('Revanche', (s) => !s.game && s.members.length === 3)
  console.log('Drei Geräte, sechs Fragen, Auswertung und Rückkehr in die Lobby bestanden.')
} finally {
  for (const { ws, send } of peers.reverse()) {
    if (ws.readyState === WebSocket.OPEN) send({ type: 'leave' })
    ws.close()
  }
}
