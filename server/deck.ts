import {DurableObject} from 'cloudflare:workers'
import {categories} from '../shared/protocol.ts'
import {questions, type Question} from './questions.ts'
import {dayKey} from './accounts.ts'
import type {Bindings} from './index.ts'

export function shuffle<T>(values:T[]):T[]{
  const a=[...values]
  const rng=crypto.getRandomValues(new Uint32Array(a.length))
  for(let i=a.length-1;i>0;i--){
    const j=rng[i]%(i+1)
    ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a
}

// Prefer questions nobody has seen, then the least recently seen by any player.
export function deal(topics:string[],histories:string[][]):Question[]{
  const distance=(id:string)=>Math.min(Infinity,...histories.map(h=>h.includes(id)?h.length-h.lastIndexOf(id):Infinity))
  const pool=shuffle(questions.filter(q=>topics.includes(q.category))).sort((a,b)=>distance(b.id)-distance(a.id))
  const picked:Question[]=[]
  while(picked.length<6) {
    for(const topic of shuffle(topics)) {
      const q=pool.find(q=>q.category===topic&&!picked.includes(q))
      if(!q)throw new Error('Zu wenige Fragen. Wähle eine weitere Kategorie.')
      picked.push(q)
      if(picked.length===6)break
    }
  }
  return picked
}

export class Editor extends DurableObject<Bindings>{
  // One small ledger enforces a global ceiling across all rooms and IPs.
  permit(kind:'checks'|'batches'){
    const kv=this.ctx.storage.kv
    const day=dayKey()
    const counts=kv.get<{day:string;checks:number;batches:number}>('usage')
    const today=counts?.day===day?counts:{day,checks:0,batches:0}
    const limit=Number(kind==='checks'?this.env.AI_CHECKS_PER_DAY:this.env.AI_BATCHES_PER_DAY)
    if(!(today[kind]<limit))return false
    today[kind]++
    kv.put('usage',today)
    return true
  }
  daily(){
    const kv=this.ctx.storage.kv
    const day=dayKey()
    const old=kv.get<{day:string;cards:Question[];history:string[]}>('edition')
    if(old?.day===day)return old
    const cards=deal(categories,[old?.history??[]])
    const history=[...old?.history??[],...cards.map(q=>q.id)].slice(-240)
    kv.put('edition',{day,cards,history})
    return {day,cards}
  }
}
