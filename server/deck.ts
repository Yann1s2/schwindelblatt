import { DurableObject } from 'cloudflare:workers'
import { categories } from '../shared/protocol.ts'
import type { Question } from './questions.ts'
import { deal } from './draw.ts'
import { dayKey } from './accounts.ts'
import type { Bindings } from './index.ts'

export class Editor extends DurableObject<Bindings> {
  // One small ledger enforces a global ceiling across all rooms and IPs.
  permit(kind: 'checks' | 'batches') {
    const kv = this.ctx.storage.kv
    const day = dayKey()
    const counts = kv.get<{ day: string; checks: number; batches: number }>('usage')
    const today = counts?.day === day ? counts : { day, checks: 0, batches: 0 }
    const limit = Number(kind === 'checks' ? this.env.AI_CHECKS_PER_DAY : this.env.AI_BATCHES_PER_DAY)
    if (!(today[kind] < limit)) return false
    today[kind]++
    kv.put('usage', today)
    return true
  }
  daily() {
    const kv = this.ctx.storage.kv
    const day = dayKey()
    const old = kv.get<{ day: string; cards: Question[]; history: string[] }>('edition')
    if (old?.day === day) return old
    const cards = deal(categories, [old?.history ?? []])
    const history = [...(old?.history ?? []), ...cards.map((q) => q.id)].slice(-240)
    kv.put('edition', { day, cards, history })
    return { day, cards }
  }
}
