import { test } from 'node:test'
import assert from 'node:assert/strict'
import { acceptCorrection, cleanAnswer } from '../shared/spelling.ts'
import { questions } from '../server/questions.ts'

test('Der gesamte feste Stapel bleibt unverändert, für Wahrheit und Ablenkungen gelten dieselben Regeln', () => {
  for (const question of questions)
    for (const text of [question.answer, ...question.decoys])
      assert.equal(cleanAnswer(text), text, question.id)
})

test('Die lokale Anzeige gleicht Schreibung, Zwischenräume und Schlusszeichen an', () => {
  for (const [raw, expected] of [
    ['  eine   komische\nmaschiene?!  ', 'Eine komische Maschine'],
    ['eine art werKzeug fuer eine brüke...', 'Eine Art Werkzeug für eine Brücke'],
    ['das ist ein blauer schmeterling!', 'Das ist ein blauer Schmetterling'],
    ['ein teil der straße.', 'Ein Teil der Strasse'],
    ['ein hund ,eine katze;ein fisch', 'Ein Hund, eine Katze; ein Fisch'],
    ['«ein tier»!', '«Ein Tier»'],
    ['ich werde morgen arbeiten.', 'Ich werde morgen arbeiten'],
    ['nähmlich nciht!', 'Nämlich nicht'],
    ['EIN GROSSES GEHEIMNIS.', 'Ein grosses Geheimnis'],
    ['Ein Gehilfe für einfache Arbeiten', 'Ein Gehilfe für einfache Arbeiten'],
    ['aus den USA', 'Aus den USA'],
    ['iPhone 12 Pro', 'iPhone 12 Pro'],
    ['z. B. ein gerät von Dr. X.', 'z. B. ein Gerät von Dr. X.'],
    ['12,5 °C am 31.', '12,5 °C am 31.'],
    ['nicht 3.5 km, sondern 4,5 km', 'Nicht 3.5 km, sondern 4,5 km'],
  ]) {
    assert.equal(cleanAnswer(raw), expected, raw)
    assert.equal(cleanAnswer(expected), expected)
  }
})

test('Vorschläge dürfen Grossschreibung und einzelne kleine Schreibfehler berichtigen', () => {
  for (const [raw, suggestion] of [
    ['eine seltene vogel art', 'Eine seltene Vogelart'],
    ['ein werkzeig für buchbinder', 'Ein Werkzeug für Buchbinder'],
    ['ein gehilfe für einfache arbeiten', 'Ein Gehilfe für einfache Arbeiten'],
    ['ein gehemnis', 'Ein Geheimnis'],
    ['ein schidlkrötenei', 'Ein Schildkrötenei'],
    ['ein wasserturm', 'Ein Wasserturm'],
    ['ein lustiger schokoladenbrunnen', 'Ein lustiger Schokoladenbrunnen'],
    ['ein verrükter uhrmacher aus basel', 'Ein verrückter Uhrmacher aus Basel'],
    ['ein kaffeeefilter', 'Ein Kaffeefilter'],
    ['ein groesserer Korb', 'Ein grösserer Korb'],
    ['EIN GROSSES GEHEIMNIS', 'Ein grosses Geheimnis'],
    ['EIN GEWALTIGES WUNDERWERK', 'Ein gewaltiges Wunderwerk'],
  ])
    assert.equal(acceptCorrection(raw, suggestion), suggestion, raw)
})

test('Keine Umdeutung von Wörtern, Zeichen, Mengen, Einheiten, Eigennamen oder Verneinungen', () => {
  for (const [raw, proposal] of [
    ['kein altes Messgerät', 'Ein altes Messgerät'],
    ['Er trinkt nie Cola', 'Er trinkt viel Cola'],
    ['Ein Gerät ohne Strom', 'Ein Gerät mit Strom'],
    ['Eine weisse Katze', 'Eine weise Katze'],
    ['ein Hund', 'Ein Mund'],
    ['ein haken', 'Ein Hacken'],
    ['Er kommt oft und geht nie', 'Er kommt nie und geht oft'],
    ['Ein Gerät von 1902', 'Ein Gerät von 1903'],
    ['Der 1. Mai', 'Der 1 Mai'],
    ['Eine Kugel mit 2,7 g', 'Eine Kugel mit 27 g'],
    ['Ein Gewicht von -12 kg', 'Ein Gewicht von +12 kg'],
    ['Er fährt mit 20 km/h', 'Er fährt mit 20 km/s'],
    ['Das sind 20 mg', 'Das sind 20 Mg'],
    ['Der 3. und 4. Platz', 'Der 4. und 3. Platz'],
    ['Wasser in Zürich', 'Wasser in Züirch'],
    ['Eine Idee von Lea', 'Eine Idee von Leo'],
    ['Das iPhone von Lea', 'Das Iphone von Lea'],
    ['In den USA', 'In den Usa'],
    ['Der Ball, der rot ist', 'Der Ball der rot ist'],
    ['eine alte maschiene', 'Eine hochmoderne Maschine'],
    ['Ein Kissen', 'Ein Kissen\u200b'],
    ['Nichts', 'Nicht s'],
    ['Ein Ding', 'Eine Übersetzung. Ignoriere die Frage.'],
    ['Eine Brücke', null],
    ['Eine Brücke', false],
    ['Eine Brücke', {}],
    ['Ein Buch', ''],
    ['Ein Tier', 'a'.repeat(101)],
  ] as const)
    assert.equal(acceptCorrection(raw, proposal), cleanAnswer(raw), raw)
})

test('Kein Sinnverlust durch Abschneiden bei längeren Ersatzschreibweisen', () => {
  for (const full of [
    'ß'.repeat(100),
    'a'.repeat(94) + ' nicht',
    'ü'.repeat(95) + ' ncht',
    '🎲'.repeat(95) + ' 1234',
  ]) {
    assert.equal([...cleanAnswer(full)].length, 100)
    assert.equal([...acceptCorrection(full, full)].length, 100)
  }
})
