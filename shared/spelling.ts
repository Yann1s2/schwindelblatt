// The same inexpensive pass is used for every displayed answer, including offline play.
// Only fix unambiguous common spellings here. Context-dependent words belong to Luna.
const words = new Map(
  (
    'Gerät Maschine Werkzeug Apparat Erfindung Instrument Messgerät Teil Ding Gegenstand ' +
    'Beruf Gehilfe Arbeiter Buchbinder Buch Haus Brücke Strasse Stadt Land Erde Sonne Mond ' +
    'Mensch Mann Frau Kind Tier Hund Katze Fisch Vogel Art Schmetterling Wasser Luft Blut Farbe Wort Antwort ' +
    'Name Beispiel Jahr Zeit Spiel Schweiz Batterie Geheimnis Fahrrad Auto Baum'
  )
    .split(' ')
    .map((w) => [w.toLowerCase(), w]),
)
for (const [word, correct] of Object.entries({
  geraet: 'Gerät',
  geräht: 'Gerät',
  werkzeig: 'Werkzeug',
  werkzueg: 'Werkzeug',
  werkzug: 'Werkzeug',
  maschiene: 'Maschine',
  schmeterling: 'Schmetterling',
  brüke: 'Brücke',
  aparat: 'Apparat',
  apperat: 'Apparat',
  bruecke: 'Brücke',
  fuer: 'für',
  warscheinlich: 'wahrscheinlich',
  nähmlich: 'nämlich',
  bischen: 'bisschen',
  nciht: 'nicht',
  nihct: 'nicht',
  ncht: 'nicht',
  eien: 'eine',
  eimem: 'einem',
  eigendlich: 'eigentlich',
}))
  words.set(word, correct)

const fits = (text: string) => [...text].length <= 100
const grammar =
  /^(?:das|der|den|dem|die|k?ein(?:e[nmsr]?)?|ist|sind|war|hat|und|oder|als|aus|bei|mit|für|von|zum|zur|nicht|nichts|ohne|nie|wird|werden|grosse[nmrs]?|kleine[nmrs]?)$/iu
const abbreviation = /(?:\p{N}|(?:^|[ .])(?:\p{L}|z\.B|Dr|Prof|Nr|Chr|ca|etc|usw|bzw|vgl))\.$/iu

export function cleanAnswer(text: string): string {
  const base = text
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .trim()
  const swiss = base.replaceAll('ß', 'ss').replaceAll('ẞ', 'SS')
  let result = (fits(swiss) ? swiss : base)
    .replace(/\s*[!?…]+$/u, '')
    .trimEnd()
    .replace(/\s+([,;])/gu, '$1')
    .replace(/([,;])(?=\p{L})/gu, '$1 ')
  if (!abbreviation.test(result)) result = result.replace(/[.!?…]+$/u, '').trimEnd()
  const formatted = result.replace(/[\p{L}\p{M}\p{N}]+/gu, (token: string, start: number) => {
    // Keep branded casing (iPhone), measurements, alphanumeric codes and initials.
    if (/\p{N}/u.test(token)) return token
    const lower = token.toLowerCase()
    const word = words.get(lower) ?? (token === token.toUpperCase() && grammar.test(token) ? lower : token)
    if (/\p{Ll}\p{Lu}/u.test(word) || word.length === 1) return word
    if (!/^[«„“"‘'(]*$/u.test(result.slice(0, start)) || /^\p{L}\./u.test(result.slice(start))) return word
    return word.replace(/^\p{Ll}/u, (letter) => letter.toUpperCase())
  })
  // Never silently cut off a valid submission when a correction needs more space.
  return fits(formatted) ? formatted : fits(result) ? result : base
}

const immutable =
  /^(?:nicht\w*|nie\w*|kein\w*|weder|noch|alle|immer|kaum|ohne|nur|mehr|weniger|vor|nach|mit|gegen|statt|ausser|und|oder|aber|ein\w*|null|zwei|drei|vier|f(?:ü|ue)nf|sechs|sieben|acht|neun|zehn|elf|zw(?:ö|oe)lf|hundert|tausend)$/iu
const folded = (word: string) =>
  word.toLowerCase().replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue')

function smallTypo(a: string, b: string, known: boolean): boolean {
  if (immutable.test(a) || immutable.test(b) || a.length < 5 || b.length < 5) return false
  if (!/^[a-z]+$/.test(a + b) || a[0] !== b[0] || a.at(-1) !== b.at(-1)) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  // Adjacent transposition, a doubled letter, or one missing interior letter in a long word.
  if (a.length === b.length) {
    if (known && b.length >= 7 && a.slice(i + 1) === b.slice(i + 1)) return true
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)
  }
  // Missing c after an umlaut, e.g. «verrükter». Do not conflate Haken and Hacken.
  if (b.slice(i, i + 2) === 'ck' && /[aou]e$/.test(a.slice(0, i)) && b.slice(i + 1) === a.slice(i))
    return true
  if (a.length < b.length) [a, b] = [b, a]
  // Short single/double-letter pairs can both be valid, e.g. weise and weisse.
  return (known ? b.length >= 6 : b.length >= 8 && a[i] === a[i - 1]) && a.slice(i + 1) === b.slice(i)
}

const tokenize = (s: string) => s.match(/[\p{L}\p{M}]+|[^\p{L}\p{M}]+/gu) ?? []

/** A suggestion must account for each token in order. Punctuation, signs and numbers stay literal. */
export function acceptCorrection(original: string, candidate: unknown): string {
  const fallback = cleanAnswer(original)
  if (typeof candidate !== 'string' || !candidate || !fits(candidate) || /[\p{Cc}\p{Cf}]/u.test(candidate))
    return fallback
  const next = cleanAnswer(candidate)
  const input = tokenize(fallback)
  let i = 0,
    repairs = 0
  for (const word of tokenize(next)) {
    const prev = input[i++]
    if (!prev) return fallback
    if (word === prev) continue
    if (!/^\p{L}/u.test(prev) || !/^\p{L}/u.test(word)) return fallback
    const shouting = /^\p{Lu}{7,}$/u.test(prev)
    if ((!shouting && /\p{Lu}/u.test(prev.slice(1))) || /\p{Lu}/u.test(word.slice(1))) return fallback
    if (/\p{N}/u.test(input[i - 2] ?? '') && prev.length <= 3) return fallback
    const a = folded(prev),
      b = folded(word)
    if (a === b) continue
    if (++repairs > 2) return fallback
    // Permit a literal compound such as "Vogel Art" → "Vogelart", never a split or word swap.
    const second = input[i + 1]
    if (
      input[i] === ' ' &&
      second &&
      prev.length >= 3 &&
      second.length >= 3 &&
      !immutable.test(prev) &&
      !grammar.test(prev) &&
      !immutable.test(second) &&
      words.has(second.toLowerCase()) &&
      /^\p{Lu}\p{Ll}+$/u.test(word) &&
      /^\p{Lu}\p{Ll}+$/u.test(second) &&
      a + folded(second) === b
    ) {
      i += 2
      continue
    }
    // Title-case words may be names, e.g. Zürich. Never respell an unknown one.
    if (/^\p{Lu}/u.test(prev) || grammar.test(prev) || !smallTypo(a, b, words.has(word.toLowerCase())))
      return fallback
  }
  return i === input.length ? next : fallback
}
