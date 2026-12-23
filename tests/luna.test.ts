import { test } from 'node:test'
import assert from 'node:assert/strict'
import { matches, generate } from '../server/luna.ts'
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
  assert.equal(await matches('test', sample, 'Eine Person, die einfache Dienste erledigt'), true)
  const result = await generate('test', ['Wörter', 'Wörter', 'Wörter'], [])
  assert.equal(result.length, 1)
  assert.equal(result[0].prompt, sample.prompt)
  assert.equal(result[0].source, '')
  assert.match(result[0].id, /^ai-[0-9a-f]{16}$/)
  assert.deepEqual(
    calls.map((s) => s.split('/').at(-1)),
    ['decisions', 'responses', 'decisions'],
  )
})
