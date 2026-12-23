import { useEffect, useRef, useState } from 'react'
import type { Snapshot, Ticket } from '../shared/protocol.ts'

export async function api<T>(path: string, data: object = {}): Promise<T> {
  const r = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(18000),
  })
  if (!r.headers.get('content-type')?.includes('application/json'))
    throw new Error('Der Spielserver ist gerade nicht erreichbar.')
  const body = await r.json()
  if (!r.ok) throw new Error(body.error || 'Bitte nochmals versuchen.')
  return body
}

export const memory = {
  read<T>(key: string, fallback: T): T {
    try {
      return JSON.parse(localStorage.getItem('sb:' + key) ?? 'null') ?? fallback
    } catch {
      return fallback
    }
  },
  save(key: string, value: unknown) {
    try {
      localStorage.setItem('sb:' + key, JSON.stringify(value))
    } catch {
      /* private mode */
    }
  },
}
type SavedSeat = Ticket & { name: string; expires: number }
export function savedSeat() {
  const seat = memory.read<SavedSeat | null>('party', null)
  if (seat && seat.expires <= Date.now()) {
    memory.save('party', null)
    return null
  }
  return seat
}
export function lastTicket(code: string) {
  try {
    return JSON.parse(sessionStorage.getItem('sb:' + code) ?? 'null') as Ticket | null
  } catch {
    return null
  }
}
export function remember(t: Ticket | null, code: string) {
  try {
    sessionStorage.setItem('sb:' + code, JSON.stringify(t))
  } catch {
    /* private mode */
  }
}

let ac: AudioContext | undefined
export function chime(notes: number[]) {
  if (!memory.read('sound', true) || !window.AudioContext) return
  try {
    ac ??= new AudioContext()
    if (ac.state === 'suspended') void ac.resume()
    const ctx = ac
    notes.forEach((f, i) => {
      const start = ctx.currentTime + i * 0.088
      const o = ctx.createOscillator(),
        gain = ctx.createGain()
      o.type = 'sine'
      o.frequency.value = f
      gain.gain.setValueAtTime(0.001, start)
      gain.gain.exponentialRampToValueAtTime(0.07, start + 0.009)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24)
      o.connect(gain)
      gain.connect(ctx.destination)
      o.start(start)
      o.stop(start + 0.25)
    })
  } catch {
    /* audio is optional */
  }
}

export function useRoom(ticket: Ticket | null, expired: (s: string) => void) {
  const [state, setState] = useState<Snapshot>()
  const [online, setOnline] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const socket = useRef<WebSocket | null>(null)
  const drift = useRef(0)
  const expire = useRef(expired)
  expire.current = expired
  const phase = state?.game?.phase
  useEffect(() => {
    window.scrollTo(0, 0)
    if (phase)
      chime(phase === 'end' ? [392, 494, 587, 784] : phase === 'reveal' ? [523, 659, 784] : [440, 587])
    setError('')
    setBusy('')
  }, [phase, ticket])
  useEffect(() => {
    setState(undefined)
    setOnline(false)
    if (!ticket) return
    let disposed = false,
      retries = 0,
      timer = 0,
      last = 0
    const { secret, code } = ticket
    function connect() {
      if (disposed) return
      const ws = new WebSocket(
        (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/room/' + code,
      )
      socket.current = ws
      last = Date.now()
      ws.onopen = () => ws.send(JSON.stringify({ type: 'hello', secret }))
      ws.onmessage = (e) => {
        if (disposed || ws !== socket.current) return
        last = Date.now()
        if (e.data === 'pong') return
        const msg = JSON.parse(e.data)
        if (msg.type === 'error') {
          setBusy('')
          setError(msg.error)
          return
        }
        if (msg.type !== 'state') return
        const s: Snapshot = msg.state
        drift.current = s.now - Date.now()
        setOnline(true)
        retries = 0
        setState(s)
        const g = s.game
        if (s.mode === 'party') {
          const name = s.members.find((m) => m.id === s.me)?.name
          if (name) memory.save('party', { secret, code, name, expires: Date.now() + 7200000 })
        }
        setBusy((prev) =>
          (prev === 'lie' && !g?.lie && g?.phase === 'write') ||
          (prev === 'vote' && !g?.vote && g?.phase === 'vote')
            ? prev
            : '',
        )
        if (g) {
          const ids = memory.read<string[]>('seen', []).filter((v) => v !== g.question.id)
          memory.save('seen', [...ids, g.question.id].slice(-160))
        }
      }
      ws.onclose = (e) => {
        if (disposed || ws !== socket.current) return
        setOnline(false)
        setBusy('')
        if (e.code === 4001) {
          expire.current(e.reason || 'Der Raum wurde geschlossen.')
          return
        }
        if (++retries % 4 === 1)
          api('info', { code }).catch((e) => {
            if (!disposed && ws === socket.current && e.message.includes('gefunden'))
              expire.current(e.message)
          })
        timer = window.setTimeout(connect, Math.min(6000, 450 * 2 ** retries) + Math.random() * 240)
      }
    }
    function ping() {
      const ws = socket.current
      if (!ws) return
      if (Date.now() - last > 33000 || ws.readyState > 1) {
        clearTimeout(timer)
        ws.onclose = null
        ws.close()
        setOnline(false)
        setBusy('')
        connect()
      } else if (ws.readyState === 1) ws.send('ping')
    }
    function focus() {
      if (!document.hidden) ping()
    }
    connect()
    const heartbeat = window.setInterval(ping, 12000)
    document.addEventListener('visibilitychange', focus)
    window.addEventListener('online', ping)
    return () => {
      disposed = true
      clearTimeout(timer)
      clearInterval(heartbeat)
      socket.current?.close()
      document.removeEventListener('visibilitychange', focus)
      window.removeEventListener('online', ping)
    }
  }, [ticket])
  function send(type: string, data: object = {}) {
    const ws = socket.current
    if (!ws || ws.readyState !== 1) {
      setError('Verbindung wird wiederhergestellt …')
      return
    }
    setError('')
    setBusy(type)
    ws.send(JSON.stringify({ type, index: state?.game?.index, ...data }))
  }
  return { state, online, error, setError, busy, send, offset: drift.current }
}
export type RoomLink = ReturnType<typeof useRoom>
