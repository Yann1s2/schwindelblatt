import { DurableObject } from 'cloudflare:workers'
import type { Profile } from '../shared/protocol.ts'

export type { Profile }
export type Auth = { token: string; profile: Profile }
type Result = { id: string; coins: number; points: number; hits: number; fooled: number; completed: boolean }
type User = { id: string; name: string; avatar: number; coins: number }
type GuestStatus = { playedToday: boolean; name?: string; todayRoom?: string }
type Reservation = { uid: string; startCoins: number; settled: number }
const guestId = /^guest-[0-9a-f]{64}$/
const guestRetention = 48 * 60 * 60 * 1000

const zurich = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Zurich',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function dayKey(date = new Date()): string {
  return zurich.format(date)
}

// Arithmetic on calendar dates is independent of 23/25-hour local days.
function shift(day: string, days: number) {
  const date = new Date(day + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function monday(day: string) {
  return shift(day, -((new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7))
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error('Spiel: ' + message)
}

function handle(value: string) {
  const name = typeof value === 'string' ? value.trim().normalize('NFKC') : ''
  check(
    /^[\p{L}\p{N}][\p{L}\p{N}_-]{1,15}$/u.test(name),
    'Wähle 2 bis 16 Zeichen und beginne mit einem Buchstaben oder einer Ziffer.',
  )
  return { name, key: name.toLowerCase() }
}

const encode = (text: string) => new TextEncoder().encode(text)
const sessionHash = (token: string) => crypto.subtle.digest('SHA-256', encode(token))
const randomSalt = () => crypto.getRandomValues(new Uint8Array(16)).buffer

async function derive(password: string, salt: ArrayBuffer) {
  check(
    typeof password === 'string' && password.length >= 8 && password.length <= 128,
    'Dein Passwort braucht 8 bis 128 Zeichen.',
  )
  // Hosted Workers cap a single PBKDF2 call at 100,000 iterations.
  // Feed each output into the next call, with a different salt per pass.
  let material = encode(password).buffer
  for (let pass = 0; pass < 6; pass++) {
    const key = await crypto.subtle.importKey('raw', material, 'PBKDF2', false, ['deriveBits'])
    const domain = new Uint8Array(salt.byteLength + 1)
    domain.set(new Uint8Array(salt))
    domain[salt.byteLength] = pass
    material = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        hash: 'SHA-256',
        iterations: 100_000,
        salt: domain,
      },
      key,
      256,
    )
  }
  return material
}

// The account directory coordinates unique usernames, mutual friendships and
// atomic reservation for a whole table. Live game traffic stays in room objects.
export class Accounts extends DurableObject {
  readonly #db: SqlStorage

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env)
    this.#db = ctx.storage.sql
    this.#db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, normalized TEXT NOT NULL UNIQUE,
        salt BLOB NOT NULL, verifier BLOB NOT NULL,
        avatar INTEGER NOT NULL DEFAULT 0, coins INTEGER NOT NULL DEFAULT 30 CHECK (coins >= 0)
      );
      CREATE TABLE IF NOT EXISTS sessions (
        hash BLOB PRIMARY KEY, uid TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS expiration ON sessions(expires);
      CREATE TABLE IF NOT EXISTS friendships (
        sender TEXT NOT NULL REFERENCES users(id), recipient TEXT NOT NULL REFERENCES users(id),
        accepted INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(sender, recipient)
      );
      CREATE INDEX IF NOT EXISTS invitations ON friendships(recipient);
      CREATE TABLE IF NOT EXISTS attempts (
        uid TEXT NOT NULL REFERENCES users(id), day TEXT NOT NULL, room TEXT NOT NULL,
        startCoins INTEGER NOT NULL, reserved INTEGER NOT NULL, settled INTEGER NOT NULL DEFAULT 0,
        completed INTEGER NOT NULL DEFAULT 0, points INTEGER NOT NULL DEFAULT 0,
        hits INTEGER NOT NULL DEFAULT 0, fooled INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY(uid, day)
      );
      CREATE INDEX IF NOT EXISTS daily_room ON attempts(day, room);
      CREATE TABLE IF NOT EXISTS guest_attempts (
        uid TEXT NOT NULL, day TEXT NOT NULL, room TEXT NOT NULL, name TEXT NOT NULL,
        settled INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(uid, day)
      );
      CREATE INDEX IF NOT EXISTS guest_room ON guest_attempts(day, room);
    `)
  }

  async register(value: string, password: string): Promise<Auth> {
    const { name, key } = handle(value)
    const salt = randomSalt()
    const verifier = await derive(password, salt)
    const id = crypto.randomUUID()
    const added = this.#db.exec(
      'INSERT INTO users (id,name,normalized,salt,verifier) VALUES (?,?,?,?,?) ON CONFLICT(normalized) DO NOTHING',
      id,
      name,
      key,
      salt,
      verifier,
    )
    check(added.rowsWritten > 0, 'Dieser Name ist schon vergeben.')
    return this.#open(id)
  }

  async login(value: string, password: string): Promise<Auth> {
    const { key } = handle(value)
    const [row] = this.#db
      .exec<{ id: string; salt: ArrayBuffer; verifier: ArrayBuffer }>(
        'SELECT id,salt,verifier FROM users WHERE normalized=?',
        key,
      )
      .toArray()
    const verifier = await derive(password, row?.salt ?? randomSalt())
    check(row && crypto.subtle.timingSafeEqual(row.verifier, verifier), 'Name oder Passwort stimmt nicht.')
    return this.#open(row.id)
  }

  async #open(id: string): Promise<Auth> {
    const token = crypto.randomUUID() + crypto.randomUUID()
    const hash = await sessionHash(token)
    const now = Date.now()
    this.#db.exec('DELETE FROM sessions WHERE expires<=?', now)
    this.#db.exec('INSERT INTO sessions VALUES (?,?,?)', hash, id, now + 30 * 86_400_000)
    return { token, profile: this.#profile(id) }
  }

  async logout(token: string) {
    if (typeof token === 'string' && token.length === 72) {
      this.#db.exec('DELETE FROM sessions WHERE hash=?', await sessionHash(token))
    }
  }

  async #sessionUser(token: string) {
    if (typeof token !== 'string' || token.length !== 72) return undefined
    const hash = await sessionHash(token)
    const [session] = this.#db
      .exec<{ uid: string }>('SELECT uid FROM sessions WHERE hash=? AND expires>?', hash, Date.now())
      .toArray()
    return session?.uid
  }

  async #identify(token: string) {
    const uid = await this.#sessionUser(token)
    check(uid, 'Bitte melde dich erneut an.')
    return uid
  }

  async dailyProfile(token: string): Promise<Profile | null> {
    const uid = await this.#sessionUser(token)
    return uid ? this.#profile(uid) : null
  }

  async profile(token: string): Promise<Profile> {
    return this.#profile(await this.#identify(token))
  }

  #streak(id: string, today: string) {
    let count = 0
    let expected = today
    for (const { day } of this.#db.exec<{ day: string }>(
      'SELECT day FROM attempts WHERE uid=? AND completed=1 ORDER BY day DESC',
      id,
    )) {
      if (day !== expected && (count !== 0 || day !== shift(today, -1))) break
      count++
      expected = shift(day, -1)
    }
    return count
  }

  #profile(id: string): Profile {
    const today = dayKey()
    const start = monday(today)
    const user = this.#db.exec<User>('SELECT id,name,avatar,coins FROM users WHERE id=?', id).one()
    const totals = this.#db
      .exec<{ games: number; hits: number; fooled: number; points: number; weekPoints: number }>(
        `
      SELECT TOTAL(completed) AS games, TOTAL(hits) AS hits, TOTAL(fooled) AS fooled,
             TOTAL(points) AS points, TOTAL(CASE WHEN day>=? THEN points END) AS weekPoints
      FROM attempts WHERE uid=?
    `,
        start,
        id,
      )
      .one()
    const [daily] = this.#db
      .exec<{ room: string; settled: number }>(
        'SELECT room,settled FROM attempts WHERE uid=? AND day=?',
        id,
        today,
      )
      .toArray()
    const profile: Profile = {
      ...user,
      ...totals,
      streak: this.#streak(id, today),
      unlocked: Math.min(8, totals.games + 1),
      playedToday: !!daily,
      ...(daily && !daily.settled ? { todayRoom: daily.room } : {}),
      friends: [],
      incoming: [],
      outgoing: [],
    }
    const contacts = this.#db
      .exec<{ id: string; name: string; avatar: number; sender: string; accepted: number }>(
        `
      SELECT u.id,u.name,u.avatar,f.sender,f.accepted FROM friendships f
      JOIN users u ON u.id=CASE WHEN f.sender=? THEN f.recipient ELSE f.sender END
      WHERE f.sender=? OR f.recipient=? ORDER BY u.normalized
    `,
        id,
        id,
        id,
      )
      .toArray()
    for (const contact of contacts) {
      if (contact.accepted) {
        const { weekPoints } = this.#db
          .exec<{ weekPoints: number }>(
            'SELECT TOTAL(points) AS weekPoints FROM attempts WHERE uid=? AND day>=?',
            contact.id,
            start,
          )
          .one()
        profile.friends.push({
          name: contact.name,
          avatar: contact.avatar,
          weekPoints,
          streak: this.#streak(contact.id, today),
        })
      } else {
        const pending = contact.sender === id ? profile.outgoing : profile.incoming
        pending.push(contact.name)
      }
    }
    profile.friends.sort((a, b) => b.weekPoints - a.weekPoints)
    return profile
  }

  #contact(name: string, self: string) {
    const [other] = this.#db
      .exec<{ id: string }>('SELECT id FROM users WHERE normalized=?', handle(name).key)
      .toArray()
    check(other, 'Unter diesem Namen gibt es kein Konto.')
    check(other.id !== self, 'Gib den Namen einer anderen Person ein.')
    return other.id
  }

  async friend(token: string, name: string) {
    const id = await this.#identify(token)
    const other = this.#contact(name, id)
    // Only the recipient can turn a pending invitation into a friendship.
    const reverse = this.#db
      .exec('SELECT 1 FROM friendships WHERE sender=? AND recipient=?', other, id)
      .toArray()
    if (reverse.length) {
      this.#db.exec('UPDATE friendships SET accepted=1 WHERE sender=? AND recipient=?', other, id)
    } else {
      this.#db.exec('INSERT OR IGNORE INTO friendships (sender,recipient) VALUES (?,?)', id, other)
    }
    return this.#profile(id)
  }

  async removeFriend(token: string, name: string) {
    const id = await this.#identify(token)
    const other = this.#contact(name, id)
    this.#db.exec(
      'DELETE FROM friendships WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)',
      id,
      other,
      other,
      id,
    )
    return this.#profile(id)
  }

  async avatar(token: string, avatar: number) {
    const id = await this.#identify(token)
    const current = this.#profile(id)
    check(
      Number.isInteger(avatar) && avatar >= 0 && avatar < current.unlocked,
      'Dieser Avatar ist noch gesperrt.',
    )
    this.#db.exec('UPDATE users SET avatar=? WHERE id=?', avatar, id)
    return { ...current, avatar }
  }

  // Anonymous seats have no account, friend entry or persistent score. The
  // room alone knows the ticket, and the browser cookie never enters a room.
  guestStatus(uid: string): GuestStatus {
    check(guestId.test(uid), 'Ungültige Gastkennung.')
    const [guest] = this.#db
      .exec<{ room: string; name: string; settled: number }>(
        'SELECT room,name,settled FROM guest_attempts WHERE uid=? AND day=?',
        uid,
        dayKey(),
      )
      .toArray()
    if (!guest) return { playedToday: false }
    return { playedToday: true, name: guest.name, ...(!guest.settled ? { todayRoom: guest.room } : {}) }
  }

  #scheduleGuestCleanup() {
    const [first] = this.#db
      .exec<{ day: string }>('SELECT day FROM guest_attempts ORDER BY day LIMIT 1')
      .toArray()
    if (first) return this.ctx.storage.setAlarm(Date.parse(first.day + 'T00:00:00Z') + guestRetention)
  }

  async alarm() {
    // Keep an extra calendar day so rooms spanning midnight can still settle.
    const cutoff = new Date(Date.now() - guestRetention).toISOString().slice(0, 10)
    this.#db.exec('DELETE FROM guest_attempts WHERE day<=?', cutoff)
    await this.#scheduleGuestCleanup()
  }

  #reservations(day: string, room: string) {
    return this.#db
      .exec<Reservation>(
        `SELECT uid,startCoins,settled FROM attempts WHERE day=? AND room=?
       UNION ALL SELECT uid,30,settled FROM guest_attempts WHERE day=? AND room=?`,
        day,
        room,
        day,
        room,
      )
      .toArray()
  }

  // These two methods are called only by the game server. No endpoint accepts
  // a client-supplied result, account ID, day or starting balance.
  reserve(day: string, room: string, ids: string[], names: string[] = []): Record<string, number> {
    check(day === dayKey(), 'Die Tagesausgabe hat gewechselt. Öffnet einen neuen Raum.')
    check(
      ids.length >= 3 && ids.length <= 8 && new Set(ids).size === ids.length,
      'Ihr braucht drei bis acht verschiedene Mitspieler.',
    )
    const reserved = this.ctx.storage.transactionSync(() => {
      const now = Date.now()
      const retry = this.#reservations(day, room)
      if (retry.length) {
        check(
          retry.length === ids.length && retry.every((r) => !r.settled && ids.includes(r.uid)),
          'Diese Tagespartie hat bereits stattgefunden.',
        )
        return Object.fromEntries(retry.map((r) => [r.uid, r.startCoins]))
      }
      const balances: Record<string, number> = {}
      for (const [i, uid] of ids.entries()) {
        if (guestId.test(uid)) {
          const name = names[i]
          check(name, 'Für das Daily fehlt ein Gastname.')
          const added = this.#db.exec(
            'INSERT OR IGNORE INTO guest_attempts (uid,day,room,name) VALUES (?,?,?,?)',
            uid,
            day,
            room,
            name,
          )
          check(added.rowsWritten > 0, name + ' hat das heutige Daily schon gestartet.')
          balances[uid] = 30
          continue
        }
        const [user] = this.#db.exec<User>('SELECT id,name,avatar,coins FROM users WHERE id=?', uid).toArray()
        check(user, 'Dieser Spieler konnte nicht gefunden werden.')
        const [previous] = this.#db
          .exec<{ day: string }>(
            'SELECT day FROM attempts WHERE uid=? AND (day=? OR (settled=0 AND reserved>?)) LIMIT 1',
            uid,
            day,
            now - 7_200_000,
          )
          .toArray()
        check(
          !previous,
          previous?.day === day
            ? `${user.name} hat das heutige Daily schon gestartet.`
            : `${user.name} hat noch eine offene Partie von gestern.`,
        )
        this.#db.exec(
          'INSERT INTO attempts (uid,day,room,startCoins,reserved) VALUES (?,?,?,?,?)',
          uid,
          day,
          room,
          user.coins,
          now,
        )
        balances[uid] = user.coins
      }
      return balances
    })
    if (ids.some((uid) => guestId.test(uid))) {
      const cleanup = this.#scheduleGuestCleanup()
      if (cleanup) this.ctx.waitUntil(cleanup)
    }
    return reserved
  }

  finish(day: string, room: string, results: Result[]) {
    this.ctx.storage.transactionSync(() => {
      const rows = this.#reservations(day, room)
      check(
        rows.length > 0 &&
          results.length === rows.length &&
          new Set(results.map((r) => r.id)).size === rows.length,
        'Die Wertung ist unvollständig.',
      )
      for (const result of results) {
        const row = rows.find((r) => r.uid === result.id)
        check(row, 'Dieser Spieler gehört nicht zu diesem Daily.')
        if (row.settled) continue
        const { id, coins, completed, points, hits, fooled } = result
        check(
          [coins, points, hits, fooled].every((n) => Number.isSafeInteger(n) && n >= 0) &&
            typeof completed === 'boolean',
          'Ungültige Wertung.',
        )
        if (guestId.test(id)) {
          this.#db.exec('UPDATE guest_attempts SET settled=1 WHERE uid=? AND day=?', id, day)
          continue
        }
        this.#db.exec(
          'UPDATE users SET coins=MAX(0,coins+?) WHERE id=?',
          coins - row.startCoins + (completed ? 5 : 0),
          id,
        )
        this.#db.exec(
          `UPDATE attempts SET settled=1,completed=?,points=?,hits=?,fooled=?
                       WHERE uid=? AND day=?`,
          Number(completed),
          points,
          hits,
          fooled,
          id,
          day,
        )
      }
    })
  }
}
