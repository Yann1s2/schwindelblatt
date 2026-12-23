import { test } from 'node:test'
import assert from 'node:assert/strict'
import { categories } from '../shared/protocol.ts'
import { normalize, validateCard } from '../server/game.ts'
import { questions } from '../server/questions.ts'

test('Jede Kategorie reicht für mindestens zwei verschiedene Partien ohne KI', () => {
  assert.deepEqual(new Set(questions.map(q => q.category)), new Set(categories))
  for (const category of categories) {
    const cards = questions.filter(q => q.category === category)
    assert.ok(cards.length >= 12, category)
  }
  assert.equal(new Set(questions.map(q => q.id)).size, questions.length)
  assert.equal(new Set(questions.map(q => normalize(q.prompt))).size, questions.length)
})

test('Jede redaktionelle Frage hat eine Quelle, Varianten und drei spielbare Ablenkungen', () => {
  for (const q of questions) {
    assert.doesNotThrow(() => validateCard(q), q.id)
    assert.equal(q.decoys.length, 3, q.id)
    assert.ok(q.aliases.length > 0, q.id)
    assert.equal(new URL(q.source).protocol, 'https:', q.id)
    assert.ok(q.prompt.endsWith('?'), q.id)
    assert.ok(q.prompt.length <= 155 && q.explanation.length <= 250, q.id)
    assert.ok(q.explanation.length > q.answer.length, q.id)
  }
})
