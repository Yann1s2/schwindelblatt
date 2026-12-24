import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createGame,
  next,
  normalize,
  submit,
  tick,
  validateCard,
  validateLie,
  view,
  vote,
} from '../server/game.ts'
import type { Game } from '../server/game.ts'

const people = ['Cian', 'Lea', 'Noah', 'Mia'].map((id) => ({ id, coins: 30 }))
const deck = Array.from({ length: 6 }, (_, index) => ({
  id: 'q' + index,
  category: 'Wörter',
  prompt: index === 0 ? 'Was ist ein Kalfaktor?' : 'Testfrage ' + index,
  answer: 'Ein Gehilfe für einfache Arbeiten',
  aliases: ['Hilfskraft', 'Hilfsarbeiter', 'Gehilfe'],
  decoys: ['Ein Fassmacher', 'Ein Sprengmeister', 'Ein Bankangestellter'],
  explanation: 'Früher gehörte das Einheizen der Öfen zu seinen Aufgaben.',
  source: 'https://www.duden.de/rechtschreibung/Kalfaktor',
}))

function room() {
  return createGame(people, deck, 'Cian', 0)
}

function byAuthor(game: Game, author: string) {
  return game.options.find((o) => o.authors.includes(author))!.id
}

function truth(game: Game) {
  return game.options.find((o) => o.truth)!.id
}

test('Der Start verlangt 3–8 verschiedene Personen, einen Gastgeber und sechs spielbare Fragen', () => {
  assert.throws(() => createGame(people.slice(0, 2), deck, 'Cian', 0))
  assert.throws(() => createGame([...people, ...people, ...people], deck, 'Cian', 0))
  assert.throws(() => createGame([...people, people[0]], deck, 'Cian', 0))
  assert.throws(() => createGame(people, deck, 'Tina', 0))
  assert.throws(() => createGame(people, deck.slice(1), 'Cian', 0))
  assert.throws(() => createGame(people, [...deck.slice(1), deck[1]], 'Cian', 0))
  assert.throws(() =>
    createGame(
      people,
      deck.map((q) => ({ ...q, decoys: ['A', 'a', 'B'] })),
      'Cian',
      0,
    ),
  )
  assert.throws(() =>
    createGame(
      people,
      deck.map((q) => ({ ...q, decoys: ['A', 'B', 'Hilfskraft'] })),
      'Cian',
      0,
    ),
  )
  assert.throws(() =>
    createGame(
      people.map((p) => ({ ...p, coins: -1 })),
      deck,
      'Cian',
      0,
    ),
  )
  assert.equal(room().deadline, 35_000)
})

test('Dieselbe Prüfung gilt für neue Fragen und den festen Stapel', () => {
  const card = deck[0]
  assert.doesNotThrow(() => validateCard({ ...card, source: '' }))
  assert.throws(() => validateCard({ ...card, answer: 'x'.repeat(101) }))
  assert.throws(() => validateCard({ ...card, explanation: ' ' }))
  assert.throws(() => validateCard({ ...card, decoys: ['Erste', 'Zweite', 'Eine Hilfskraft!'] }))
  assert.throws(() => validateCard({ ...card, decoys: ['Zwei', 'Drei', 'Eine Zwei'] }))
})

test('Das Rechenbeispiel aus den Spielregeln stimmt für alle vier Personen', () => {
  const g = room()
  submit(g, 'Cian', 'Ein Werkzeug zum Glätten von Buchrücken', 100)
  submit(g, 'Lea', 'Ein Mass für die Härte von Wasser', 200)
  submit(g, 'Noah', 'Ein warmer Fallwind in den Alpen', 300)
  submit(g, 'Mia', 'Ein Prüfer für die Qualität von Kalk', 400)
  assert.equal(g.phase, 'vote')
  assert.equal(g.deadline, 20_400)
  assert.equal(g.options.length, 5)
  vote(g, 'Cian', truth(g), 5, 500)
  vote(g, 'Lea', byAuthor(g, 'Cian'), 2, 600)
  vote(g, 'Noah', byAuthor(g, 'Cian'), 0, 700)
  vote(g, 'Mia', byAuthor(g, 'Lea'), 5, 800)
  const state = view(g, 'Lea')
  assert.equal(state.phase, 'reveal')
  assert.equal(state.deadline, 15_800)
  assert.deepEqual(state.results, {
    Cian: { points: 11, delta: 16, stake: 5, hit: true, fooled: 2 },
    Lea: { points: 3, delta: 1, stake: 2, hit: false, fooled: 1 },
    Noah: { points: 0, delta: 0, stake: 0, hit: false, fooled: 0 },
    Mia: { points: 0, delta: -5, stake: 5, hit: false, fooled: 0 },
  })
  assert.deepEqual(
    Object.values(state.players).map((p) => p.coins),
    [46, 31, 30, 25],
  )
  assert.deepEqual(state.options.find((o) => o.own)?.voters, ['Mia'])
  assert.deepEqual(state.options.find((o) => o.truth)?.voters, ['Cian'])
  assert.equal(state.explanation, deck[0].explanation)
  assert.equal(state.source, deck[0].source)
})

test('Auch der Gastgeber kann keine fremden Eingaben, Stimmen, Einsätze oder Folgefragen lesen', () => {
  const g = room()
  assert.throws(() => view(g, 'Tina'))
  assert.throws(() => view(g, '__proto__'))
  submit(g, 'Lea', 'Krankenpfleger', 100)
  const writing = view(g, 'Cian')
  assert.deepEqual(writing.question, { id: 'q0', category: 'Wörter', prompt: deck[0].prompt })
  assert.deepEqual(writing.options, [])
  assert.equal(writing.players.Lea.done, true)
  assert.equal(writing.players.Lea.bluffs, 0)
  assert.equal(view(g, 'Lea').lie, 'Krankenpfleger')
  const json = JSON.stringify(writing)
  for (const hidden of ['Krankenpfleger', deck[0].answer, deck[0].source, deck[1].prompt, 'Hilfskraft']) {
    assert.equal(json.includes(hidden), false)
  }
  tick(g, g.deadline)
  vote(g, 'Lea', truth(g), 10, 36_000)
  const voting = view(g, 'Cian')
  assert.equal(voting.players.Lea.done, true)
  assert.equal(voting.players.Lea.coins, 30)
  assert.equal(voting.players.Lea.votes, 0)
  assert.equal(voting.players.Lea.hits, 0)
  for (const field of ['lie', 'vote', 'results', 'source', 'explanation'])
    assert.equal(field in voting, false)
  assert.equal(voting.options.length, 4)
  for (const option of voting.options) {
    assert.deepEqual(Object.keys(option).sort(), ['id', 'own', 'text'])
    assert.equal(option.own, false)
  }
  const personal = view(g, 'Lea')
  assert.deepEqual(personal.vote, { optionId: truth(g), stake: 10 })
  assert.deepEqual(
    personal.options.filter((o) => o.own).map((o) => o.text),
    ['Krankenpfleger'],
  )
  assert.deepEqual(
    personal.options.map((o) => o.id),
    voting.options.map((o) => o.id),
  )
})

test('Wahrheit, Varianten und ungültige Texte werden abgewiesen, danach kann man neu schreiben', () => {
  const g = room()
  assert.equal(normalize('  ÜBERGRÖSSE, Weiß!  '), 'uebergroesse weiss')
  for (const bad of [
    '',
    ' \u200b ',
    '...!',
    'a'.repeat(101),
    deck[0].answer,
    'Gehilfe fuer einfache Arbeiten',
    'Eine HILFSKRAFT!',
    'Hilfs-Arbeiter',
    'Ein Ge\u200bhilfe',
    'Es ist ein Gehilfe.',
  ]) {
    assert.throws(() => submit(g, 'Mia', bad, 20))
  }
  assert.throws(() => submit(g, 'Tina', 'Test', 20))
  assert.throws(() => submit(g, 'Mia', 1 as unknown as string, 20))
  assert.deepEqual(g.lies, {})
  assert.equal(validateLie(g, 'Mia', '  Zwei\n   Dinge   ', 20), 'Zwei Dinge')
  assert.deepEqual(g.lies, {})
  submit(g, 'Mia', 'a'.repeat(100), 20)
  assert.throws(() => submit(g, 'Mia', 'Eine zweite Abgabe', 30))
  assert.equal(g.lies.Mia, 'a'.repeat(100))
})

test('Gleiche Lügen zählen für beide Autoren, keiner darf darauf tippen und Ablenkungen bleiben eindeutig', () => {
  const g = room()
  submit(g, 'Lea', 'Ein Fassmacher', 100)
  submit(g, 'Cian', 'Fassmacher!', 110)
  submit(g, 'Noah', 'Müller', 120)
  submit(g, 'Mia', 'MUELLER.', 130)
  assert.equal(g.options.length, 4)
  assert.equal(new Set(g.options.map((o) => normalize(o.text))).size, 4)
  const barrel = byAuthor(g, 'Cian')
  const miller = byAuthor(g, 'Mia')
  assert.equal(byAuthor(g, 'Lea'), barrel)
  assert.equal(byAuthor(g, 'Noah'), miller)
  assert.throws(() => vote(g, 'Cian', barrel, 0, 150))
  assert.throws(() => vote(g, 'Lea', barrel, 0, 150))
  vote(g, 'Cian', miller, 0, 150)
  vote(g, 'Lea', truth(g), 0, 160)
  vote(g, 'Noah', barrel, 0, 170)
  vote(g, 'Mia', barrel, 0, 180)
  assert.deepEqual(
    Object.values(g.players).map((p) => p.points),
    [6, 11, 3, 3],
  )
  assert.deepEqual(view(g, 'Noah').options.find((o) => o.id === barrel)?.authors, ['Lea', 'Cian'])
})

test('Eine rechtzeitige Eingabe zählt auch nach Prüfung und lässt die vollen 20 Sekunden zum Tippen', () => {
  const g = room()
  for (const { id } of people) submit(g, id, 'Antwort ' + id, 34_900, 36_500)
  assert.equal(g.phase, 'vote')
  assert.equal(g.deadline, 56_500)
  assert.equal(tick(g, 36_501), false)
  assert.throws(() => submit(g, 'Mia', 'Erneuter Versuch', 34_901, 36_502))
})

test('Versäumte Abgaben kosten nichts, Bluffpunkte und Tipps bleiben unabhängig voneinander', () => {
  const g = room()
  submit(g, 'Cian', 'Fahrer', 34_999)
  assert.throws(() => submit(g, 'Lea', 'Pilot', 35_000))
  assert.equal(tick(g, 34_999), false)
  assert.equal(tick(g, 35_000), true)
  assert.equal(g.deadline, 55_000)
  assert.throws(() => submit(g, 'Lea', 'Pilot', 34_999))
  vote(g, 'Lea', byAuthor(g, 'Cian'), 10, 54_990)
  vote(g, 'Mia', truth(g), 0, 54_999)
  assert.throws(() => vote(g, 'Noah', truth(g), 10, 55_000))
  assert.equal(tick(g, 55_000), true)
  assert.deepEqual(g.players.Cian, { coins: 33, points: 3, hits: 0, fooled: 1, bluffs: 1, votes: 0 })
  assert.deepEqual(g.players.Mia, { coins: 35, points: 5, hits: 1, fooled: 0, bluffs: 0, votes: 1 })
  assert.equal(g.players.Noah.coins, 30)
  assert.equal(g.players.Lea.coins, 20)
  const snapshot = structuredClone(g)
  assert.equal(tick(g, 80_000), false)
  assert.deepEqual(g, snapshot)
})

test('Nur zulässige Antworten und finanzierbare Einsätze zählen, jeder Tipp genau einmal', () => {
  const g = createGame(
    people.map((p) => ({ ...p, coins: 2 })),
    deck,
    'Cian',
    0,
  )
  assert.throws(() => vote(g, 'Mia', 'nichts', 0, 30))
  tick(g, 35_000)
  assert.equal(g.options.length, 4)
  const good = truth(g)
  const decoy = g.options.find((o) => !o.truth)!.id
  for (const stake of [-5, 1, 2.5, 5, 10, Infinity, NaN, '0' as unknown as number]) {
    assert.throws(() => vote(g, 'Mia', good, stake, 36_000))
  }
  assert.throws(() => vote(g, 'Mia', 'fremde Option', 2, 36_000))
  assert.throws(() => vote(g, 'Tina', good, 2, 36_000))
  assert.deepEqual(g.ballots, {})
  vote(g, 'Mia', decoy, 2, 36_000)
  assert.throws(() => vote(g, 'Mia', good, 2, 36_010))
  tick(g, 55_000)
  assert.equal(g.players.Mia.coins, 0)
  next(g, 'Cian', 56_000)
  tick(g, g.deadline)
  assert.throws(() => vote(g, 'Mia', good, 0, 92_000))
  vote(g, 'Mia', truth(g), 0, 92_000)
  tick(g, g.deadline)
  assert.equal(g.players.Mia.coins, 5)
})

test('Nur der Gastgeber darf sofort umblättern. Nach 15 Sekunden dürfen alle im Raum weiter.', () => {
  const g = room()
  assert.throws(() => next(g, 'Cian', 0))
  tick(g, 40_000)
  assert.equal(g.deadline, 60_000)
  assert.throws(() => next(g, 'Cian', 40_001))
  tick(g, 60_000)
  assert.equal(g.deadline, 75_000)
  assert.throws(() => next(g, 'Noah', 74_999))
  assert.throws(() => next(g, 'Tina', 75_000))
  next(g, 'Noah', 75_000)
  assert.equal(g.index, 1)
  assert.equal(g.deadline, 110_000)
  assert.throws(() => next(g, 'Cian', 75_001))
  assert.deepEqual(view(g, 'Noah').options, [])
  assert.ok(!('results' in view(g, 'Noah')))
})

test('Sechs Runden bei jeder Gruppengrösse überstehen das Speichern. Gleiche Punkte bleiben trotz Einsätzen gleich.', () => {
  for (let count = 3; count <= 8; count++) {
    const seats = Array.from({ length: count }, (_, i) => ({ id: 'p' + i, coins: 30 }))
    let time = 0
    let game = createGame(seats, deck, 'p0', time)
    for (let i = 0; i < 6; i++) {
      const current = view(game, 'p0')
      assert.equal(current.index, i)
      assert.equal(current.phase, 'write')
      assert.equal(current.lie, undefined)
      assert.equal(current.vote, undefined)
      assert.equal(current.players.p0.done, false)
      for (const { id } of seats) submit(game, id, 'Antwort ' + id, ++time)
      assert.equal(game.options.length, count + 1)
      game = JSON.parse(JSON.stringify(game))
      for (const { id } of seats) vote(game, id, truth(game), id === 'p0' ? 10 : 0, ++time)
      assert.equal(view(game, 'p0').phase, 'reveal')
      next(game, 'p0', ++time)
    }
    const final = view(game, 'p0')
    assert.equal(final.phase, 'end')
    assert.equal(final.deadline, 0)
    assert.equal(final.index, 5)
    assert.equal(final.players.p0.coins, 120)
    assert.equal(final.players.p1.coins, 60)
    assert.ok(
      Object.values(final.players).every(
        (p) => p.points === 30 && p.hits === 6 && p.votes === 6 && p.bluffs === 6,
      ),
    )
    assert.equal(tick(game, ++time), false)
    assert.throws(() => next(game, 'p0', ++time))
  }
})

test('Wahrheit, Lügen und Füllantworten haben dieselbe Schreibweise', () => {
  const g = createGame(people, deck.map(q => ({...q, answer:'eine Straße.', decoys:['eine Gasse.', 'ein Weg.', 'ein Platz.']})), 'Cian', 0)
  for (const {id} of people) submit(g, id, 'eine Brücke.', 1)
  assert.deepEqual(g.options.map(o=>o.text).sort(), ['Eine Strasse','Eine Brücke','Eine Gasse','Ein Weg'].sort())
  assert.equal(g.options.find(o=>o.text==='Eine Brücke')?.authors.length,4)
})
