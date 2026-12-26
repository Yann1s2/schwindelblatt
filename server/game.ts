import { cleanAnswer } from '../shared/spelling.ts'
import type { Question } from './questions.ts'

type Phase = 'write' | 'vote' | 'reveal' | 'end'
type Player = {
  points: number
  coins: number
  hits: number
  fooled: number
  bluffs: number
  votes: number
}
type Ballot = { optionId: string; stake: number }
type Option = { id: string; text: string; truth: boolean; authors: string[]; voters: string[] }
type Result = { points: number; delta: number; stake: number; hit: boolean; fooled: number }

// Only GameView may cross the server boundary. Game stays JSON-serializable in room storage.
export type Game = {
  hostId: string
  phase: Phase
  deadline: number
  index: number
  questions: Question[]
  players: Record<string, Player>
  lies: Record<string, string>
  ballots: Record<string, Ballot>
  options: Option[]
  results: Record<string, Result>
}

export type GameView = {
  phase: Phase
  deadline: number
  index: number
  question: Pick<Question, 'id' | 'category' | 'prompt'>
  players: Record<string, Player & { done: boolean }>
  lie?: string
  vote?: Ballot
  options: Array<{
    id: string
    text: string
    own: boolean
    truth?: boolean
    authors?: string[]
    voters?: string[]
  }>
  explanation?: string
  source?: string
  results?: Record<string, Result>
}

const WRITE_MS = 35_000
const VOTE_MS = 20_000
const HOST_MS = 15_000
const STAKES = [0, 2, 5, 10]

export function normalize(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll('ß', 'ss')
    .replaceAll('ä', 'ae')
    .replaceAll('ö', 'oe')
    .replaceAll('ü', 'ue')
    .normalize('NFD')
    .replace(/[\p{M}\p{Cf}]/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function key(text: string): string {
  // Common German articles or a short lead-in should not turn an answer into a bluff.
  const plain = normalize(text)
  const stripped = plain.replace(
    /^(?:(?:es ist|das ist|auf|mit|in|im|am|ein|eine|einer|einem|einen|der|die|das|dem|den) )+/,
    '',
  )
  return stripped.replaceAll(' ', '')
}

function checkMember(game: Game, id: string) {
  if (!Object.hasOwn(game.players, id)) throw new Error('Du spielst in dieser Partie nicht mit.')
}

export function validateCard(q: Question): void {
  if (
    !q ||
    ![q.id, q.category, q.prompt, q.explanation].every((v) => typeof v === 'string' && v.trim()) ||
    !Array.isArray(q.aliases) ||
    !Array.isArray(q.decoys) ||
    [q.answer, ...q.aliases, ...q.decoys].some((v) => typeof v !== 'string' || [...v].length > 100 || !key(v))
  ) {
    throw new Error('Eine Frage ist unvollständig oder hat zu lange Antworten.')
  }
  const answers = new Set([q.answer, ...q.aliases].map((a) => key(cleanAnswer(a))))
  const decoys = new Set(q.decoys.map((a) => key(cleanAnswer(a))))
  if (decoys.size < 3 || decoys.size !== q.decoys.length || [...decoys].some((k) => answers.has(k))) {
    throw new Error('Eine Frage braucht mindestens drei verschiedene, falsche Ablenkantworten.')
  }
}

export function createGame(
  players: { id: string; coins: number }[],
  questions: Question[],
  hostId: string,
  now: number,
): Game {
  if (players.length < 3 || players.length > 8)
    throw new Error('Für eine Partie braucht ihr 3 bis 8 Personen.')
  const ids = new Set(players.map((p) => p.id))
  if (
    ids.size !== players.length ||
    !ids.has(hostId) ||
    players.some(
      (p) => !p.id || Object.hasOwn(Object.prototype, p.id) || !Number.isSafeInteger(p.coins) || p.coins < 0,
    )
  )
    throw new Error('Die Spielerliste ist ungültig. Bitte öffne den Raum erneut.')

  if (questions.length !== 6 || new Set(questions.map((q) => q.id)).size !== 6) {
    throw new Error('Für eine Partie braucht es sechs verschiedene Fragen.')
  }
  questions.forEach(validateCard)
  return {
    hostId,
    phase: 'write',
    deadline: now + WRITE_MS,
    index: 0,
    questions,
    players: Object.fromEntries(
      players.map(({ id, coins }) => [id, { points: 0, coins, hits: 0, fooled: 0, bluffs: 0, votes: 0 }]),
    ),
    lies: {},
    ballots: {},
    options: [],
    results: {},
  }
}

// Check before calling the external classifier and again when committing its result.
export function validateLie(game: Game, id: string, text: string, now: number): string {
  checkMember(game, id)
  if (game.phase !== 'write' || now >= game.deadline) throw new Error('Die Schreibzeit ist vorbei.')
  if (game.lies[id]) throw new Error('Du hast schon eine Antwort abgegeben.')
  if (typeof text !== 'string' || text.length > 512)
    throw new Error('Deine Antwort darf höchstens 100 Zeichen haben.')
  const clean = text
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .trim()
  if ([...clean].length > 100) throw new Error('Deine Antwort darf höchstens 100 Zeichen haben.')
  const candidate = key(clean)
  if (!candidate) throw new Error('Schreib eine Antwort mit Buchstaben oder Zahlen.')
  const q = game.questions[game.index]
  const formatted = key(cleanAnswer(clean))
  if (!formatted) throw new Error('Schreib eine Antwort mit Buchstaben oder Zahlen.')
  if (
    [q.answer, ...q.aliases].some(
      (a) => [candidate, formatted].includes(key(a)) || key(cleanAnswer(a)) === formatted,
    )
  ) {
    throw new Error('Zu nah an der Wahrheit! Erfinde eine andere Antwort.')
  }
  return clean
}

export function submit(game: Game, id: string, text: string, receivedAt: number, processedAt = receivedAt) {
  const clean = validateLie(game, id, text, receivedAt)
  game.lies[id] = clean
  // Classifier latency counts against neither the writing nor the voting time.
  if (Object.keys(game.lies).length === Object.keys(game.players).length) startVote(game, processedAt)
}

function startVote(game: Game, now: number) {
  const q = game.questions[game.index]
  const options = new Map<string, Option>()
  function add(text: string, truth = false) {
    // Format before grouping. A spelling fix can turn two bluffs into one shared option.
    const shown = cleanAnswer(text)
    const k = key(shown)
    if (!options.has(k))
      options.set(k, { id: crypto.randomUUID(), text: shown, truth, authors: [], voters: [] })
    return options.get(k)!
  }
  add(q.answer, true)
  for (const [author, text] of Object.entries(game.lies)) add(text).authors.push(author)
  for (const decoy of q.decoys) {
    if (options.size >= 4) break
    add(decoy)
  }
  // Draw one order for the whole room, independent of author and time of submission.
  game.options = [...options.values()]
  const random = crypto.getRandomValues(new Uint32Array(game.options.length))
  for (let i = game.options.length - 1; i > 0; i--) {
    const j = Math.floor((random[i] / 2 ** 32) * (i + 1))
    const tmp = game.options[i]
    game.options[i] = game.options[j]
    game.options[j] = tmp
  }
  game.phase = 'vote'
  game.deadline = now + VOTE_MS
}

export function vote(game: Game, id: string, optionId: string, stake: number, now: number) {
  checkMember(game, id)
  if (game.phase !== 'vote' || now >= game.deadline) throw new Error('Die Tippzeit ist vorbei.')
  if (game.ballots[id]) throw new Error('Du hast schon getippt.')
  const option = game.options.find((o) => o.id === optionId)
  if (!option) throw new Error('Wähle eine Antwort aus dieser Runde.')
  if (option.authors.includes(id)) throw new Error('Deine eigene Lüge kannst du nicht wählen.')
  if (!STAKES.includes(stake) || stake > game.players[id].coins) {
    throw new Error('Wähle einen Einsatz, den du dir leisten kannst.')
  }
  game.ballots[id] = { optionId, stake }
  if (Object.keys(game.ballots).length === Object.keys(game.players).length) reveal(game, now)
}

function reveal(game: Game, now: number) {
  const ids = Object.keys(game.players)
  for (const o of game.options) o.voters = ids.filter((id) => game.ballots[id]?.optionId === o.id)
  const truth = game.options.find((o) => o.truth)!
  for (const id of ids) {
    const player = game.players[id]
    const ballot = game.ballots[id]
    const hit = truth.voters.includes(id)
    const bluff = game.options.find((o) => o.authors.includes(id))
    const fooled = bluff?.voters.length ?? 0
    const points = (hit ? 5 : 0) + fooled * 3
    const stake = ballot?.stake ?? 0
    const delta = points + (hit ? stake : -stake)
    game.results[id] = { points, delta, stake, hit, fooled }
    player.points += points
    player.coins += delta
    player.hits += Number(hit)
    player.fooled += fooled
    player.bluffs += Number(!!bluff)
    player.votes += Number(!!ballot)
  }
  game.phase = 'reveal'
  game.deadline = now + HOST_MS
}

// A delayed alarm must not take away the next phase's time or skip the discussion.
export function tick(game: Game, now: number): boolean {
  if (now < game.deadline) return false
  if (game.phase === 'write') startVote(game, now)
  else if (game.phase === 'vote') reveal(game, now)
  else return false
  return true
}

export function next(game: Game, id: string, now: number) {
  checkMember(game, id)
  if (game.phase !== 'reveal') throw new Error('Warte auf die Auflösung.')
  if (id !== game.hostId && now < game.deadline) throw new Error('Gleich kannst auch du weiterblättern.')
  if (game.index + 1 === game.questions.length) {
    game.phase = 'end'
    game.deadline = 0
    return
  }
  game.index++
  game.phase = 'write'
  game.deadline = now + WRITE_MS
  game.lies = {}
  game.ballots = {}
  game.options = []
  game.results = {}
}

export function view(game: Game, id: string): GameView {
  checkMember(game, id)
  const { phase, deadline, index } = game
  const { id: questionId, category, prompt, explanation, source } = game.questions[index]
  const revealed = phase === 'reveal' || phase === 'end'
  const state: GameView = {
    phase,
    deadline,
    index,
    question: { id: questionId, category, prompt },
    players: Object.fromEntries(
      Object.entries(game.players).map(([pid, player]) => {
        const done = revealed || (phase === 'write' ? !!game.lies[pid] : !!game.ballots[pid])
        const { points, coins, hits, fooled, bluffs, votes } = player
        return [pid, { points, coins, hits, fooled, bluffs, votes, done }]
      }),
    ),
    options: game.options.map(({ id: optionId, text, truth, authors, voters }) => ({
      id: optionId,
      text,
      own: authors.includes(id),
      ...(revealed ? { truth, authors: [...authors], voters: [...voters] } : {}),
    })),
  }
  if (game.lies[id]) state.lie = cleanAnswer(game.lies[id])
  if (game.ballots[id]) state.vote = { ...game.ballots[id] }
  if (revealed) {
    state.explanation = explanation
    state.source = source
    state.results = structuredClone(game.results)
  }
  return state
}
