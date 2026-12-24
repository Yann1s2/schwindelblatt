import { createGame, next, submit, tick, view, vote, type Game } from '../server/game.ts'
import type { Question } from '../server/questions.ts'
import type { Member, Snapshot } from '../shared/protocol.ts'

// Only this small exercise deck ships to browsers. The real question bank stays on the server.
const deck: Question[] = [
  {
    id: 'demo-1',
    category: 'Wörter',
    prompt: 'Was ist ein Kalfaktor?',
    answer: 'Ein Gehilfe für einfache Arbeiten',
    aliases: [
      'Gehilfe',
      'Helfer',
      'Hilfskraft',
      'Hilfsarbeiter',
      'Handlanger',
      'Einheizer',
      'Gefängnishelfer',
    ],
    explanation: 'Früher gehörte auch das Anheizen der Öfen zu seinen Aufgaben. Daher kommt der Name.',
    decoys: [
      'Ein Mass für die Wasserhärte',
      'Ein warmer Fallwind in den Alpen',
      'Ein Prüfer für die Qualität von Kalk',
    ],
    source: 'https://www.duden.de/rechtschreibung/Kalfaktor',
  },
  {
    id: 'demo-2',
    category: 'Tiere',
    prompt: 'Welche Farbe hat das Blut eines Kraken, wenn es Sauerstoff transportiert?',
    answer: 'Blau',
    aliases: ['Blaues Blut', 'Dunkelblau', 'Hellblau', 'Bläulich', 'Blue'],
    explanation:
      'Im Blut der Kraken bindet ein kupferhaltiges Eiweiss den Sauerstoff. Dabei färbt es sich blau.',
    decoys: ['Grün', 'Violett', 'Dunkelrot'],
    source: 'https://www.nhm.ac.uk/discover/octopuses-keep-surprising-us-here-are-eight-examples-how.html',
  },
  {
    id: 'demo-3',
    category: 'Erfindungen',
    prompt: 'Wofür waren die ersten beiden Basketballkörbe eigentlich gedacht?',
    answer: 'Für Pfirsiche',
    aliases: [
      'Pfirsiche',
      'Pfirsichkörbe',
      'Obst',
      'Früchte',
      'Obstkörbe',
      'Für Obst',
      'Für Früchte',
      'Pfirsich',
    ],
    explanation:
      'Der Hausmeister brachte James Naismith zwei Pfirsichkörbe. Nach jedem Treffer musste jemand den Ball wieder herausfischen.',
    decoys: ['Für Schmutzwäsche', 'Für die Fischerei', 'Für Kaminholz'],
    source: 'https://springfield.edu/about/birthplace-of-basketball',
  },
  {
    id: 'demo-4',
    category: 'Geografie',
    prompt: 'Welches Fabelwesen ist das Nationaltier Schottlands?',
    answer: 'Das Einhorn',
    aliases: ['Einhorn', 'Einhörner', 'Unicorn'],
    explanation:
      'Das Einhorn steht für Stärke und Reinheit. Es ziert schon seit Jahrhunderten schottische Wappen.',
    decoys: ['Das Ungeheuer von Loch Ness', 'Der Greif', 'Der Drache'],
    source: 'https://www.visitscotland.com/things-to-do/culture-history',
  },
  {
    id: 'demo-5',
    category: 'Sprache',
    prompt: 'Wessen Kleidung gab dem Cappuccino seinen Namen?',
    answer: 'Die der Kapuzinermönche',
    aliases: [
      'Kapuziner',
      'Kapuzinermönche',
      'Kapuzinermönch',
      'Mönche',
      'Kutte der Kapuziner',
      'Kapuzinerorden',
    ],
    explanation: 'Das Braun des Kaffees mit Milch erinnerte an die Farbe einer Kapuzinerkutte.',
    decoys: ['Die der venezianischen Gondoliere', 'Die der päpstlichen Garde', 'Die der Köche am Königshof'],
    source: 'https://www.duden.de/rechtschreibung/Cappuccino',
  },
  {
    id: 'demo-6',
    category: 'Weltraum',
    prompt: 'Welcher Planet braucht für eine Drehung um sich selbst länger als für eine Runde um die Sonne?',
    answer: 'Die Venus',
    aliases: ['Venus', 'Planet Venus', 'Abendstern', 'Morgenstern'],
    explanation:
      'Die Venus schafft den Umlauf um die Sonne in 225 Erdtagen. Für eine einzige Drehung braucht sie 243.',
    decoys: ['Der Merkur', 'Der Saturn', 'Der Neptun'],
    source: 'https://science.nasa.gov/venus/venus-facts/',
  },
]

const me = 'you'
const bots = ['Lea', 'Noah', 'Mia']
const delays = { write: [1200, 2450, 3600], vote: [600, 1100, 1850] }

export class DebugSession {
  private game: Game
  private members: Member[]
  private phaseStart: number
  private pausedAt?: number

  constructor(name: string, now = Date.now()) {
    const guest = name.trim().slice(0, 16) || 'Gast'
    this.members = [
      { id: me, name: guest, avatar: 0, online: true },
      ...bots.map((bot, i) => ({
        id: bot,
        name: bot.toLowerCase() === guest.toLowerCase() ? bot + ' (Bot)' : bot,
        avatar: i + 1,
        online: true,
      })),
    ]
    this.phaseStart = now
    this.game = this.start(0, now)
  }

  private start(index: number, now: number) {
    const players = this.members.map(({ id }) => ({ id, coins: 30 }))
    const game = createGame(players, deck, me, now)
    game.index = index
    return game
  }

  get paused() {
    return this.pausedAt !== undefined
  }

  snapshot(now: number): Snapshot {
    const game = view(this.game, me)
    if (this.pausedAt !== undefined && game.phase !== 'end') game.deadline += now - this.pausedAt
    return {
      code: 'DEBUG',
      mode: 'party',
      me,
      host: me,
      ai: false,
      now,
      categories: deck.map((q) => q.category),
      members: this.members.map((member) => ({ ...member })),
      game,
    }
  }

  // Bot moves are ordinary engine actions. Even matching lies must obey the self-vote rule.
  private moveBots(now: number, finish: boolean) {
    const g = this.game
    const phase = g.phase
    if (phase !== 'write' && phase !== 'vote') return false
    const time = Math.min(now, g.deadline - 1)
    let changed = false
    for (const [i, id] of bots.entries()) {
      if (!finish && time - this.phaseStart < delays[phase][i]) continue
      if (phase === 'write') {
        if (g.lies[id]) continue
        submit(g, id, deck[g.index].decoys[i], time)
      } else {
        if (g.ballots[id]) continue
        const options = g.options.filter((o) => !o.authors.includes(id))
        const bluff = options.find((o) => o.authors.includes(me))
        const truth = options.find((o) => o.truth)!
        const rival = options.find((o) => o.authors.includes(bots[(i + 1) % bots.length]))
        // The opening round demonstrates a successful bluff. Later rounds vary by player.
        const choice = g.index === 0 ? 0 : (i + g.index) % 3
        const target = choice === 0 ? (bluff ?? truth) : choice === 1 ? truth : (rival ?? truth)
        const stake = [0, 2, 5, 10][(g.index + i) % 4]
        vote(g, id, target.id, stake <= g.players[id].coins ? stake : 0, time)
      }
      changed = true
    }
    return changed
  }

  tick(now: number) {
    if (this.paused) return false
    const changed = this.moveBots(now, false)
    if (!tick(this.game, now)) return changed
    this.phaseStart = now
    return true
  }

  act(type: string, data: Record<string, unknown>, now: number) {
    const g = this.game
    const time = this.pausedAt ?? now
    if (type === 'pause') {
      if (this.pausedAt === undefined) {
        this.tick(now)
        this.pausedAt = now
      } else {
        if (g.phase !== 'end') g.deadline += now - this.pausedAt
        this.phaseStart += now - this.pausedAt
        this.pausedAt = undefined
      }
      return
    }

    if (type === 'restart' || type === 'again' || (type === 'skip' && g.phase === 'end')) {
      this.pausedAt = undefined
      this.game = this.start(0, now)
      this.phaseStart = now
      return
    }
    if (type === 'jump') {
      const index = data.index
      if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= deck.length)
        throw new Error('Wähle eine Runde zwischen 1 und 6.')
      this.game = this.start(index, time)
      this.phaseStart = time
      return
    }
    const phase = g.phase
    if (type === 'skip') {
      if (phase === 'reveal') next(g, me, time)
      else {
        this.moveBots(time, true)
        g.deadline = time
        tick(g, time)
      }
    } else if (type === 'next') next(g, me, time)
    else if (type === 'lie' || type === 'vote') {
      if (type === 'lie') submit(g, me, typeof data.text === 'string' ? data.text : '', time)
      else {
        if (typeof data.optionId !== 'string' || typeof data.stake !== 'number')
          throw new Error('Wähle eine Antwort und deinen Einsatz.')
        vote(g, me, data.optionId, data.stake, time)
      }
      // Fast testers never need to wait for the remaining bots.
      if (phase === g.phase) this.moveBots(time, true)
    } else throw new Error('Unbekannte Testaktion.')
    this.phaseStart = time
  }
}
