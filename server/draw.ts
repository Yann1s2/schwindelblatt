import { questions, type Question } from './questions.ts'

export function shuffle<T>(values: T[]): T[] {
  const a = [...values]
  const rng = crypto.getRandomValues(new Uint32Array(a.length))
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng[i] % (i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Prefer questions nobody has seen, then the least recently seen by any player.
export function deal(topics: string[], histories: string[][]): Question[] {
  if (!topics.length || new Set(topics).size !== topics.length) throw new Error('Ungültige Kategorien.')
  const distances = new Map<string, number>()
  const distance = (id: string) => distances.get(id) ?? Infinity
  for (const history of histories)
    history.forEach((id, i) => distances.set(id, Math.min(distance(id), history.length - i)))
  const pool = shuffle(questions.filter((q) => topics.includes(q.category))).sort(
    (a, b) => distance(b.id) - distance(a.id),
  )
  const picked: Question[] = []
  while (picked.length < 6) {
    for (const topic of shuffle(topics)) {
      const q = pool.find((q) => q.category === topic && !picked.includes(q))
      if (!q) throw new Error('Zu wenige Fragen. Wähle eine weitere Kategorie.')
      picked.push(q)
      if (picked.length === 6) break
    }
  }
  return picked
}
