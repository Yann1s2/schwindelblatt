import { cleanAnswer } from '../shared/spelling.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reviewBluff, generate } from '../server/luna.ts'
import { questions } from '../server/questions.ts'

test('Luna prüft Umschreibungen ohne Kontodaten und übernimmt nur geprüfte Fragen', async (t) => {
  const sample = questions[0]
  const calls: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    const payload = JSON.parse(String(options.body))
    calls.push(url)
    assert.equal(payload.model, 'gpt-6-luna')
    if (url.endsWith('/responses')) {
      assert.equal(payload.store, false)
      if (payload.text.format.name === 'bluff') {
        assert.equal(payload.max_output_tokens, 128)
        assert.equal(payload.reasoning.effort, 'none')
        const input = JSON.parse(payload.input)
        assert.deepEqual(Object.keys(input), ['Frage', 'Lösung', 'Varianten', 'Eingabe'])
        return reply(input.Eingabe, true)
      }
      const text = JSON.stringify({
        questions: [sample, questions[1], { ...sample, decoys: [sample.answer] }],
      })
      return Response.json({ output: [{ type: 'message', content: [{ type: 'output_text', text }] }] })
    }
    const input = JSON.parse(payload.input)
    if (!Array.isArray(input))
      assert.deepEqual(Object.keys(input), ['Frage', 'Lösung', 'Varianten', 'Eingabe'])
    return Response.json({ answers: [{ probability: 0.98 }, { probability: 0.2 }] })
  })
  assert.equal(
    (await reviewBluff('test', sample, 'Eine Person, die einfache Dienste erledigt')).matches,
    true,
  )
  const result = await generate('test', ['Wörter', 'Wörter', 'Wörter'], [])
  assert.equal(result.length, 1)
  assert.equal(result[0].prompt, sample.prompt)
  assert.equal(result[0].source, '')
  assert.match(result[0].id, /^ai-[0-9a-f]{16}$/)
  assert.deepEqual(
    calls.map((s) => s.split('/').at(-1)),
    ['responses', 'responses', 'decisions'],
  )
})

function reply(text: string, matches = false) {
  return Response.json({
    output: [{ content: [{ type: 'output_text', text: JSON.stringify({ matches, text }) }] }],
  })
}

test('Kurze Korrekturen bleiben erhalten, riskante Änderungen nicht', async (t) => {
  let proposed = ''
  t.mock.method(globalThis, 'fetch', async () => reply(proposed))
  for (const [input, suggestion, accept] of [
    ['eine seltene vogel art', 'Eine seltene Vogelart', true],
    ['ein werkzeig für buchbinder', 'Ein Werkzeug für Buchbinder', true],
    ['kein altes Messgerät', 'Ein altes Messgerät', false],
    ['Ein Gerät von 1902', 'Ein Gerät von 1903', false],
    ['Eine Sägemaschine', 'Ein Gehilfe für einfache Arbeiten', false],
    ['Ein winziges Tier', 'x'.repeat(101), false],
  ] as const) {
    proposed = suggestion
    assert.equal(
      (await reviewBluff('test', questions[0], input)).text,
      accept ? suggestion : cleanAnswer(input),
    )
  }
})

test('Eine leere Korrektur behält den Bluff und eine abgebrochene Prüfung wird nicht übernommen', async (t) => {
  let complete = true
  t.mock.method(globalThis, 'fetch', async () =>
    complete
      ? reply('')
      : Response.json({
          status: 'incomplete',
          output: [{ content: [{ type: 'output_text', text: '{"matches":true,"text":""}' }] }],
        }),
  )
  const original = 'Ein alter Kompass'
  assert.deepEqual(await reviewBluff('test', questions[0], original), { matches: false, text: original })
  complete = false
  await assert.rejects(reviewBluff('test', questions[0], original))
})
