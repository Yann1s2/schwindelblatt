import { Accounts } from './accounts.ts'
import { Editor } from './deck.ts'
import { Room } from './room.ts'
import { categories } from '../shared/protocol.ts'
export { Room, Accounts, Editor }

export interface Bindings {
  ROOM: DurableObjectNamespace<Room>
  ACCOUNTS: DurableObjectNamespace<Accounts>
  EDITOR: DurableObjectNamespace<Editor>
  LIMIT: RateLimit
  LOGIN_LIMIT: RateLimit
  OPENAI_API_KEY?: string
  AI_CHECKS_PER_DAY: string
  AI_BATCHES_PER_DAY: string
}

function json(data: unknown, status = 200, cookie?: string) {
  const headers = new Headers({ 'Cache-Control': 'private, no-store' })
  if (cookie) headers.set('Set-Cookie', cookie)
  return Response.json(data, { status, headers })
}
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function randomCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(5)), (x) => alphabet[x % 32]).join('')
}
async function guestSeatId(token: string) {
  // Only a one-way pseudonym is visible in the list of participants.
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('daily:' + token))
  return 'guest-' + Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
export function message(e: unknown) {
  if (e instanceof Error && e.message.includes('Spiel: ')) return e.message.split('Spiel: ').at(-1)!
  return 'Das hat gerade nicht geklappt. Versuch es nochmals.'
}
export function check(value: unknown, reason: string): asserts value {
  if (!value) throw new Error('Spiel: ' + reason)
}

export default {
  async fetch(req: Request, env: Bindings): Promise<Response> {
    const url = new URL(req.url)
    const origin = req.headers.get('Origin')
    const local = ['localhost', '127.0.0.1'].includes(url.hostname)
    if (origin && origin !== url.origin && !(local && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)))
      return json({ error: 'Ungültiger Ursprung.' }, 403)
    const path = url.pathname.slice(5)
    const key = req.headers.get('CF-Connecting-IP') ?? 'local'
    const login = ['login', 'register'].includes(path)
    // Friends often share one Wi-Fi connection. Reconnects do not consume
    // the same allowance as opening invitations and joining a room.
    const socket =
      /^room\/[A-Z2-9]{5}$/.test(path) && req.headers.get('Upgrade')?.toLowerCase() === 'websocket'
    if (!(await (login ? env.LOGIN_LIMIT : env.LIMIT).limit({ key: socket ? 'ws:' + key : key })).success)
      return json({ error: 'Zu viele Anfragen. Warte kurz und versuche es erneut.' }, 429)
    if (socket) return env.ROOM.getByName(path.slice(5)).fetch(req)
    if (path === 'health') return json({ ok: true, luna: !!env.OPENAI_API_KEY })
    if (req.method !== 'POST' || !req.headers.get('Content-Type')?.startsWith('application/json'))
      return json({ error: 'Ungültige Anfrage.' }, 400)
    try {
      check(Number(req.headers.get('Content-Length') ?? 0) <= 8192, 'Eingabe zu lang.')
      const text = await req.text()
      check(text.length <= 8192, 'Eingabe zu lang.')
      const data = JSON.parse(text)
      const cookies = req.headers.get('cookie') ?? ''
      const token = cookies.match(/(?:^|; *)sb_user=([a-f0-9-]{72})(?:;|$)/)?.[1] ?? ''
      const guestToken = cookies.match(/(?:^|; *)sb_guest=([a-f0-9-]{72})(?:;|$)/)?.[1]
      const cookie = (t: string) =>
        'sb_user=' +
        t +
        '; HttpOnly; SameSite=Lax; Path=/api; Max-Age=' +
        (t ? 2592000 : 0) +
        (local ? '' : '; Secure')
      const accounts = env.ACCOUNTS.getByName('users')
      if (path === 'session') {
        const profile = token ? await accounts.dailyProfile(token) : null
        const guest =
          !profile && guestToken
            ? await accounts.guestStatus(await guestSeatId(guestToken))
            : { playedToday: false }
        return json({ profile, guest })
      }
      if (path === 'register' || path === 'login') {
        const auth = await accounts[path](data.name, data.password)
        return json(auth.profile, 200, cookie(auth.token))
      }
      if (path === 'logout') {
        await accounts.logout(token)
        return json({ ok: true }, 200, cookie(''))
      }
      if (path === 'profile') return json(token ? await accounts.profile(token) : null)
      if (path === 'avatar') return json(await accounts.avatar(token, data.avatar))
      if (path === 'friend' || path === 'removeFriend') return json(await accounts[path](token, data.name))
      if (!['create', 'join', 'info'].includes(path)) return json({ error: 'Unbekannter Weg.' }, 404)
      const create = path === 'create'
      const code = create ? randomCode() : String(data.code).trim().toUpperCase()
      check(/^[A-Z2-9]{5}$/.test(code), 'Der Raumcode hat fünf Zeichen.')
      const room = env.ROOM.getByName(code)
      const info = create ? ({ mode: data.mode === 'daily' ? 'daily' : 'party' } as const) : await room.info()
      if (path === 'info') return json(info)
      const profile = info.mode === 'daily' && token ? await accounts.dailyProfile(token) : null
      const guestKey =
        info.mode === 'daily' && !profile ? (guestToken ?? crypto.randomUUID() + crypto.randomUUID()) : null
      const guestId = guestKey ? await guestSeatId(guestKey) : undefined
      const daily = profile ?? (guestId && guestToken ? await accounts.guestStatus(guestId) : null)
      if (daily?.playedToday && (create || daily.todayRoom !== code))
        return json({ error: 'Du hast die heutige Tagesausgabe bereits gespielt.' }, 409)
      const name =
        daily?.name ??
        (typeof data.name === 'string' ? data.name.trim().normalize('NFKC').replace(/\s+/gu, ' ') : '')
      check(
        /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._'-]{0,15}$/u.test(name),
        'Wähle einen Namen mit 1 bis 16 Zeichen.',
      )
      const seen: string[] = Array.isArray(data.seen)
        ? data.seen.filter((v: unknown) => typeof v === 'string' && /^[a-z0-9-]{1,24}$/.test(v)).slice(-160)
        : []
      const topics =
        info.mode === 'party' && Array.isArray(data.categories)
          ? categories.filter((c) => data.categories.includes(c))
          : categories
      check(topics.length, 'Wähle mindestens eine Kategorie.')
      return json(
        await room.enter(create, code, info.mode, topics, data.ai !== false, {
          name,
          id: profile?.id ?? guestId ?? crypto.randomUUID(),
          avatar: profile?.avatar ?? Math.floor(Math.random() * 8),
          seen,
        }),
        200,
        // A 25-hour Swiss calendar day plus the room's two-hour grace period.
        guestKey
          ? 'sb_guest=' +
              guestKey +
              '; HttpOnly; SameSite=Lax; Path=/api; Max-Age=97200' +
              (local ? '' : '; Secure')
          : undefined,
      )
    } catch (e) {
      return json({ error: message(e) }, 400)
    }
  },
} satisfies ExportedHandler<Bindings>
