import type { GameView } from '../server/game.ts'
export const categories = ['Wörter', 'Erfindungen', 'Tiere', 'Sprache', 'Geografie', 'Weltraum']
export type Mode = 'party' | 'daily'
export type Member = { id: string; name: string; avatar: number; online: boolean }
export type Snapshot = {
  code: string
  me: string
  host: string
  mode: Mode
  categories: string[]
  ai: boolean
  members: Member[]
  game?: GameView
  now: number
  day?: string
  saved?: boolean
  bonus?: boolean
}
export type Profile = {
  id: string
  name: string
  avatar: number
  coins: number
  points: number
  weekPoints: number
  streak: number
  hits: number
  games: number
  fooled: number
  playedToday: boolean
  todayRoom?: string
  friends: { name: string; avatar: number; weekPoints: number; streak: number }[]
  incoming: string[]
  outgoing: string[]
  unlocked: number
}
export type Ticket = { code: string; secret: string }
