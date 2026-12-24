import test from 'node:test'
import assert from 'node:assert/strict'
import { DebugSession } from '../src/debug.ts'

test('Die lokale Testpartie beginnt direkt und lässt sich ohne Warten bis zur Revanche spielen', () => {
  const session = new DebugSession('', 0)
  const { code, members, ai, me, host } = session.snapshot(0)
  assert.equal(code, 'DEBUG')
  assert.equal(ai, false)
  assert.equal(me, host)
  assert.deepEqual(
    members.map((m) => m.name),
    ['Gast', 'Lea', 'Noah', 'Mia'],
  )
  const ids = new Set()
  for (let i = 0; i < 6; i++) {
    const now = i * 1000
    const before = session.snapshot(now).game!
    assert.equal(before.index, i)
    assert.equal(before.phase, 'write')
    if (!i) {
      assert.equal(before.question.prompt, 'Was ist ein Kalfaktor?')
      assert.equal(before.deadline, 35000)
      assert.throws(() => session.act('lie', { text: 'Hilfskraft' }, now), /Wahrheit/)
    }
    ids.add(before.question.id)
    session.act('lie', { text: 'Ein Dampfkessel aus Marzipan' }, now + 1)
    const voting = session.snapshot(now + 2).game!
    assert.equal(voting.phase, 'vote')
    assert.equal(voting.options.length, 5)
    assert.ok(voting.options.every((o) => !('truth' in o || 'authors' in o || 'voters' in o)))
    assert.equal(voting.explanation, undefined)
    const own = voting.options.find((o) => o.own)!
    assert.throws(() => session.act('vote', { optionId: own.id, stake: 0 }, now + 3), /eigene Lüge/)
    const option = voting.options.find((o) =>
      i === 0 ? o.text === 'Ein Gehilfe für einfache Arbeiten' : !o.own,
    )!
    session.act('vote', { optionId: option.id, stake: 5 }, now + 4)
    const revealed = session.snapshot(now + 5).game!
    assert.equal(revealed.phase, 'reveal')
    assert.equal(revealed.options.filter((o) => o.truth).length, 1)
    assert.ok(revealed.options.every((o) => !o.voters!.some((id) => o.authors!.includes(id))))
    assert.ok(revealed.explanation)
    assert.ok(revealed.source?.startsWith('https://'))
    if (!i) {
      assert.equal(revealed.players[me].points, 14)
      assert.equal(revealed.players[me].coins, 49)
      assert.equal(revealed.results![me].fooled, 3)
      assert.deepEqual(revealed.options.find((o) => o.own)?.voters, ['Lea', 'Noah', 'Mia'])
    }
    session.act('next', {}, now + 6)
  }
  assert.equal(ids.size, 6)
  assert.equal(session.snapshot(6000).game?.phase, 'end')
  session.act('again', {}, 6020)
  assert.equal(session.snapshot(6030).game?.players[me].coins, 30)
  assert.equal(session.snapshot(6030).game?.index, 0)
})

test('Bei einer Pause bleiben Uhr und Bots stehen. Eingaben und Weiterschalten bleiben möglich.', () => {
  const session = new DebugSession('Sam', 0)
  const remaining = (now: number) => session.snapshot(now).game!.deadline - now
  session.act('pause', {}, 1000)
  assert.equal(session.paused, true)
  assert.equal(session.tick(50000), false)
  assert.equal(remaining(50000), 34000)
  session.act('pause', {}, 50000)
  assert.equal(session.tick(50199), false)
  assert.equal(session.tick(50200), true)
  assert.equal(session.snapshot(50200).game?.players.Lea.done, true)
  assert.equal(remaining(50200), 33800)
  session.act('pause', {}, 50200)
  session.act('lie', { text: 'Ein Wasserkocher' }, 100000)
  assert.equal(remaining(100000), 20000)
  session.act('skip', {}, 200000)
  assert.equal(session.snapshot(200000).game?.phase, 'reveal')
  assert.equal(session.snapshot(200000).game?.results?.you.fooled, 3)
  assert.equal(session.snapshot(200000).game?.players.you.coins, 39)
  session.act('jump', { index: 5 }, 210000)
  assert.equal(remaining(211000), 35000)
  assert.equal(session.paused, true)
  assert.equal(session.snapshot(211000).game?.index, 5)
  session.act('pause', {}, 220000)
  assert.equal(remaining(221000), 34000)
  assert.equal(session.paused, false)
  assert.throws(() => session.act('jump', { index: 6 }, 221000), /Runde/)
  for (const phase of ['vote', 'reveal', 'end', 'write']) {
    session.act('skip', {}, 221000)
    assert.equal(session.snapshot(221000).game?.phase, phase)
  }
  assert.equal(session.snapshot(221000).game?.index, 0)
})

test('Zeitablauf gibt die volle Tippfrist, bei derselben Lüge kann kein Bot sich selbst wählen', () => {
  const session = new DebugSession('Lea', 0)
  assert.equal(new Set(session.snapshot(0).members.map((m) => m.name)).size, 4)
  assert.equal(session.tick(36000), true)
  const voting = session.snapshot(36000).game!
  assert.equal(voting.phase, 'vote')
  assert.equal(voting.deadline, 56000)
  assert.equal(voting.options.length, 4)
  assert.equal(session.tick(56000), true)
  const reveal = session.snapshot(56000).game!
  assert.equal(reveal.phase, 'reveal')
  assert.equal(reveal.results!.you.delta, 0)
  assert.equal(session.tick(90000), false)
  session.act('restart', {}, 90000)
  session.act('lie', { text: 'Ein Mass für die Wasserhärte' }, 91000)
  assert.equal(session.snapshot(91000).game?.options.length, 4)
  session.act('skip', {}, 92000)
  const own = session.snapshot(92000).game?.options.find((o) => o.own)!
  assert.deepEqual(own.authors, ['you', 'Lea'])
  assert.deepEqual(own.voters, ['Noah', 'Mia'])
  assert.equal(session.snapshot(92000).game?.players.you.points, 6)
})

test('Zwei Debug-Partien und ihre Snapshots beeinflussen sich nicht', () => {
  const one = new DebugSession('Eins', 0)
  const two = new DebugSession('Zwei', 0)
  one.act('jump', { index: 3 }, 100)
  const state = one.snapshot(200)
  state.members[0].name = 'Anderer Spieler'
  state.game!.players.you.coins = 0
  assert.equal(one.snapshot(200).members[0].name, 'Eins')
  assert.equal(one.snapshot(200).game!.players.you.coins, 30)
  assert.equal(two.snapshot(200).game!.index, 0)
})
