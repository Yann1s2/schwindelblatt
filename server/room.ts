import { DurableObject } from 'cloudflare:workers'
import { check, message, type Bindings } from './index.ts'
import { deal } from './draw.ts'
import { createGame, view, validateLie, submit, vote, tick, next, type Game } from './game.ts'
import { generate, reviewBluff } from './luna.ts'
import type { Mode, Snapshot } from '../shared/protocol.ts'

type Guest = { id: string; name: string; avatar: number; seen: string[] }
type Seat = Guest & { secret: string }
type Table = {
  code: string
  host: string
  mode: Mode
  seats: Seat[]
  categories: string[]
  ai: boolean
  game?: Game
  day?: string
  saved?: boolean
  expires: number
  generation: string
  completed?: string[]
}
type Connection = { id?: string; since: number; count: number }
const TTL = 2 * 60 * 60 * 1000
const closed = 'Dieser Raum ist abgelaufen. Erstelle einen neuen Raum.'
function conn(ws: WebSocket): Connection {
  return ws.deserializeAttachment()
}
function send(ws: WebSocket, data: unknown) {
  if (ws.readyState === 1) ws.send(JSON.stringify(data))
}

export class Room extends DurableObject<Bindings> {
  private table?: Table
  private starting = false
  private saving = false
  private checking = new Set<string>()
  private tries = new Map<string, number>()
  // One room and round only. Simultaneous identical submissions share the same decision.
  private reviews = new Map<string, Promise<Awaited<ReturnType<typeof reviewBluff>> | null>>()
  constructor(ctx: DurableObjectState, env: Bindings) {
    super(ctx, env)
    this.table = ctx.storage.kv.get<Table>('table')
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }
  private get editor() {
    return this.env.EDITOR.getByName('desk')
  }
  private get accounts() {
    return this.env.ACCOUNTS.getByName('users')
  }
  private online() {
    return new Set(
      this.ctx
        .getWebSockets()
        .filter((s) => s.readyState === 1)
        .map((s) => conn(s)?.id),
    )
  }
  private persist(t: Table, touch = true) {
    if (touch) t.expires = Date.now() + TTL
    this.ctx.storage.kv.put('table', t)
    this.table = t
    this.schedule(t)
  }
  private schedule(t: Table) {
    const g = t.game
    const at =
      g && (g.phase === 'write' || g.phase === 'vote')
        ? g.deadline + (g.phase === 'write' && this.checking.size && Date.now() >= g.deadline ? 3600 : 0)
        : t.completed && !t.saved
          ? Date.now() + 10000
          : t.expires
    this.ctx.waitUntil(this.ctx.storage.setAlarm(at))
  }
  info() {
    check(this.table, 'Der Raum wurde nicht gefunden. Prüfe den Code.')
    return { mode: this.table.mode }
  }
  enter(create: boolean, code: string, mode: Mode, categories: string[], ai: boolean, guest: Guest) {
    check(!this.starting, 'Die Partie startet gerade.')
    if (create) check(!this.table, 'Dieser Code ist vergeben. Bitte versuche es noch einmal.')
    else check(this.table && this.table.mode === mode, 'Raum nicht gefunden. Prüfe den Code.')
    const t: Table = this.table ?? {
      code,
      mode,
      categories,
      ai: mode === 'party' && ai,
      host: guest.id,
      seats: [],
      expires: 0,
      generation: '',
    }
    const other = t.seats.find((s) => s.id === guest.id)
    if (other && mode === 'daily') return { secret: other.secret, code }
    check(!t.game, 'Die Partie läuft bereits. Warte auf die nächste Partie.')
    check(t.seats.length < 8, 'Der Raum ist voll. Es können maximal acht Personen spielen.')
    check(
      !t.seats.some((s) => s.name.toLowerCase() === guest.name.toLowerCase()),
      'Dieser Name ist im Raum schon vergeben.',
    )
    const secret = crypto.randomUUID() + crypto.randomUUID()
    if (mode === 'party') {
      const avatars = new Set(t.seats.map((s) => s.avatar))
      while (avatars.has(guest.avatar)) guest.avatar = (guest.avatar + 1) % 8
    }
    t.seats.push({ ...guest, secret })
    this.persist(t)
    this.broadcast()
    return { code, secret }
  }
  async fetch() {
    if (!this.table) return new Response('Raum nicht gefunden', { status: 404 })
    if (this.ctx.getWebSockets().length >= 32) return new Response(null, { status: 429 })
    const [client, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ since: Date.now(), count: 0 })
    return new Response(null, { status: 101, webSocket: client })
  }
  private broadcast() {
    const t = this.table
    if (!t) return
    const online = this.online()
    const members = t.seats.map(({ id, name, avatar }) => ({ id, name, avatar, online: online.has(id) }))
    for (const ws of this.ctx.getWebSockets()) {
      const me = conn(ws)?.id
      if (!me || !members.some((p) => p.id === me)) continue
      const { code, mode, host, categories, ai, day, saved } = t
      const state: Snapshot = {
        code,
        mode,
        host,
        categories,
        ai,
        day,
        saved,
        bonus: saved && t.completed?.includes(me),
        members,
        me,
        now: Date.now(),
        game: t.game && view(t.game, me),
      }
      send(ws, { type: 'state', state })
    }
  }
  private remove(t: Table, id: string) {
    for (const ws of this.ctx.getWebSockets()) if (conn(ws)?.id === id) ws.close(4001, 'Raum verlassen')
    t.seats = t.seats.filter((s) => s.id !== id)
    if (t.host === id) t.host = t.seats.find((s) => this.online().has(s.id))?.id ?? t.seats[0]?.id ?? ''
  }
  private async start(t: Table) {
    check(t.seats.length >= 3, 'Ihr braucht mindestens drei Personen.')
    const online = this.online()
    check(
      t.seats.every((s) => online.has(s.id)),
      'Warte auf alle oder entferne abwesende Personen.',
    )
    this.starting = true
    try {
      let cards
      let coins: Record<string, number> = {}
      if (t.mode === 'daily') {
        const edition = await this.editor.daily()
        cards = edition.cards
        t.day = edition.day
        coins = await this.accounts.reserve(
          t.day,
          t.code,
          t.seats.map((s) => s.id),
          t.seats.map((s) => s.name),
        )
      } else
        cards = deal(
          t.categories,
          t.seats.map((s) => s.seen),
        )
      t.generation = crypto.randomUUID()
      t.game = createGame(
        t.seats.map((s) => ({ id: s.id, coins: coins[s.id] ?? 30 })),
        cards,
        t.host,
        Date.now(),
      )
      this.tries.clear()
      this.reviews.clear()
      this.persist(t)
      this.broadcast()
      if (t.ai && this.env.OPENAI_API_KEY)
        this.ctx.waitUntil(
          this.refreshDeck(t, t.generation, this.env.OPENAI_API_KEY).catch(() =>
            console.warn('Luna: Fragepool verwendet'),
          ),
        )
    } finally {
      this.starting = false
    }
  }
  private async refreshDeck(t: Table, gen: string, key: string) {
    if (!(await this.editor.permit('batches'))) return
    const planned = t.game!.questions
    const extras = await generate(
      key,
      planned.slice(3).map((q) => q.category),
      planned.map((q) => q.answer),
    )
    if (t.generation !== gen || !t.game) return
    const remaining = planned.map((_, i) => i).filter((i) => i > t.game!.index && i >= 3)
    for (const card of extras) {
      if (
        t.seats.some((s) => s.seen.includes(card.id)) ||
        planned.some((q) => q.id === card.id || q.answer === card.answer)
      )
        continue
      const slot = remaining.find((i) => planned[i].category === card.category)
      if (slot === undefined) continue
      planned[slot] = card
      remaining.splice(remaining.indexOf(slot), 1)
    }
    this.persist(t, false)
  }
  private async lie(t: Table, g: Game, id: string, text: string, now: number) {
    let clean = validateLie(g, id, text, now)
    check(!this.checking.has(id), 'Deine Antwort wird noch geprüft.')
    const index = g.index
    const k = index + ':' + id
    const n = this.tries.get(k) ?? 0
    check(n < 5, 'Du hast schon fünf Antworten versucht. Gleich kannst du tippen.')
    this.tries.set(k, n + 1)
    const key = this.env.OPENAI_API_KEY
    if (key) {
      let correct = false
      this.checking.add(id)
      try {
        const original = clean
        let request = this.reviews.get(original)
        if (!request) {
          request = this.editor
            .permit('checks')
            .then((ok) => (ok ? reviewBluff(key, g.questions[index], original) : null))
          this.reviews.set(original, request)
        }
        const review = await request
        if (review) {
          correct = review.matches
          clean = review.text
        }
      } catch {
        this.reviews.delete(clean)
        console.warn('Luna: lokaler Antwortabgleich')
      } finally {
        this.checking.delete(id)
      }
      check(!correct, 'Zu nah an der Wahrheit! Erfinde eine andere Antwort.')
    }
    check(g.index === index && g === t.game, 'Die Runde ist vorbei.')
    submit(g, id, clean, now, Date.now())
  }
  private changed(t: Table) {
    const g = t.game
    if (g && t.mode === 'daily' && g.index === 5 && g.phase === 'reveal' && !t.completed) {
      const online = this.online()
      t.completed = Object.keys(g.players).filter(
        (id) => online.has(id) && g.players[id].votes + g.players[id].bluffs > 0,
      )
    }
    this.persist(t)
    this.broadcast()
    if (t.completed && !t.saved) this.ctx.waitUntil(this.settle(t))
  }
  private async settle(t: Table) {
    if (!t.day || t.saved || !t.game || this.saving) return
    this.saving = true
    try {
      const results = Object.entries(t.game.players).map(([id, p]) => ({
        id,
        coins: p.coins,
        points: p.points,
        hits: p.hits,
        fooled: p.fooled,
        completed: t.completed?.includes(id) ?? false,
      }))
      await this.accounts.finish(t.day, t.code, results)
      t.saved = true
      for (const row of results) if (row.completed) t.game.players[row.id].coins += 5
      this.persist(t, false)
      this.broadcast()
    } finally {
      this.saving = false
    }
  }
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const now = Date.now()
    const t = this.table
    const c = conn(ws)
    if (!t || typeof raw !== 'string' || raw.length > 2048) {
      ws.close(4001, closed)
      return
    }
    if (now - c.since > 10000) {
      c.since = now
      c.count = 0
    }
    if (++c.count > 35) {
      ws.close(4008, 'Sende langsamer')
      return
    }
    ws.serializeAttachment(c)
    try {
      const data = JSON.parse(raw)
      const id = c.id
      if (!id) {
        const seat = t.seats.find((s) => s.secret === data.secret)
        if (data.type !== 'hello' || !seat) {
          ws.close(4001, 'Ungültige Sitzung')
          return
        }
        c.id = seat.id
        ws.serializeAttachment(c)
        this.broadcast()
        return
      }
      if (!t.seats.some((s) => s.id === id)) {
        ws.close(4001, 'Raum verlassen')
        return
      }
      if (data.type === 'sync') {
        this.broadcast()
        return
      }
      check(!this.starting, 'Die Partie startet gerade.')
      const g = t.game
      if (data.type === 'leave' && (!g || (g.phase === 'end' && t.mode === 'party'))) {
        if (g && g.phase === 'end') {
          ws.close(4001, 'Raum verlassen')
          return
        }
        this.remove(t, id)
        if (!t.seats.length) {
          await this.erase()
          return
        }
      } else if (!g) {
        if (data.type === 'claim' && !this.online().has(t.host)) t.host = id
        else {
          check(id === t.host, 'Nur die Spielleitung kann das.')
          if (data.type === 'start') {
            await this.start(t)
            return
          }
          check(
            data.type === 'kick' && data.id !== id && t.seats.some((s) => s.id === data.id),
            'Ungültige Aktion.',
          )
          this.remove(t, data.id)
        }
      } else if (data.type === 'again' && g.phase === 'end' && t.mode === 'party') {
        check(t.host === id || !this.online().has(t.host), 'Die Spielleitung eröffnet die nächste Partie.')
        t.host = id
        const seen = g.questions.map((q) => q.id)
        const online = this.online()
        t.seats = t.seats.filter((s) => online.has(s.id))
        for (const s of t.seats) s.seen = [...s.seen, ...seen].slice(-160)
        t.game = undefined
      } else {
        check(data.index === g.index, 'Diese Runde ist vorbei.')
        if (data.type === 'lie') await this.lie(t, g, id, data.text, now)
        else if (data.type === 'vote') vote(g, id, data.optionId, data.stake, now)
        else if (data.type === 'next') {
          next(g, id, now)
          this.reviews.clear()
        } else throw new Error('Spiel: Ungültige Aktion.')
      }
      this.changed(t)
    } catch (e) {
      const error =
        e instanceof Error &&
        !e.message.includes('Spiel: ') &&
        /^(Du |Die |Wähle |Zu |Schreib|Deine |Warte |Gleich |Für |Eine |Bitte |Ihr )/.test(e.message)
          ? e.message
          : message(e)
      send(ws, { type: 'error', error })
    }
  }
  webSocketClose(ws: WebSocket, code: number) {
    if (ws.readyState < 2) ws.close(code === 1000 ? 1000 : 1001)
    this.broadcast()
  }
  webSocketError(ws: WebSocket) {
    ws.close(1011)
    this.broadcast()
  }
  private async erase() {
    this.table = undefined
    for (const ws of this.ctx.getWebSockets()) ws.close(4001, closed)
    await this.ctx.storage.deleteAll()
  }
  async alarm() {
    const t = this.table
    if (!t) return
    const now = Date.now()
    if (now >= t.expires) {
      await this.settle(t)
      await this.erase()
      return
    }
    if (t.completed && !t.saved) await this.settle(t)
    const g = t.game
    if (g && !(g.phase === 'write' && this.checking.size && now < g.deadline + 3600) && tick(g, now)) {
      this.changed(t)
    } else this.schedule(t)
  }
}
