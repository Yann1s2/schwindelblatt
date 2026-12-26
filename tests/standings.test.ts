import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DebugSession } from '../src/debug.ts'
import { standings } from '../src/standings.ts'

test('Geteilte Plätze, Münzen und abgegebene Antworten verändern die Wertung nicht', () => {
  const snapshot = new DebugSession('', 0).snapshot(0)
  assert.deepEqual(
    standings(snapshot).map((row) => row.rank),
    [1, 1, 1, 1],
  )
  const players = snapshot.game!.players
  players.Lea.points = players.Noah.points = 9
  players.Mia.points = 5
  players[snapshot.me].coins = 80
  players[snapshot.me].done = true
  const rows = standings(snapshot)
  assert.deepEqual(
    rows.map((row) => [row.name, row.rank, row.oldRank, row.gain]),
    [
      ['Lea', 1, 1, 0],
      ['Noah', 1, 1, 0],
      ['Mia', 3, 3, 0],
      ['Gast', 4, 4, 0],
    ],
  )
  assert.equal(rows[3].mine, true)
})

test('Ein Sprung von Platz drei an die Spitze zählt nur Treffer und Bluffs', () => {
  const session = new DebugSession('', 0)
  session.act('lie', { text: 'Ein Marmeladenglas' }, 1)
  const option = session
    .snapshot(2)
    .game!.options.find((o) => o.text === 'Ein Gehilfe für einfache Arbeiten')!
  session.act('vote', { optionId: option.id, stake: 10 }, 3)
  const snapshot = session.snapshot(4)
  const players = snapshot.game!.players
  players.Lea.points = 13
  players.Noah.points = 8
  const [winner, ...rest] = standings(snapshot)
  assert.deepEqual(
    [winner.mine, winner.points, winner.before, winner.gain, winner.rank, winner.oldRank],
    [true, 14, 0, 14, 1, 3],
  )
  assert.deepEqual(
    rest.map((row) => row.rank),
    [2, 3, 4],
  )
})
