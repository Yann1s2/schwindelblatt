import test from 'node:test'
import assert from 'node:assert/strict'
import { URL } from 'node:url'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import { Miniflare } from 'miniflare'
import type { Accounts, Auth, Profile } from '../server/accounts.ts'

// Test the real SQL schema, transactions and RPC boundary. The clock lives
// only in this test worker so that a Sunday–Monday DST transition is repeatable.
test('Daily accounts, invitations, reservation, settlement and Zurich dates', async (t) => {
  const source = await readFile(new URL('../server/accounts.ts', import.meta.url), 'utf8')
  const contents =
    stripTypeScriptTypes(source) +
    `
      const RealDate = Date
      let clock
      globalThis.Date = class extends RealDate {
        static now() { return RealDate.parse(clock) }
        constructor(...args) { super(...(args.length ? args : [clock])) }
      }
      export class TestAccounts extends Accounts {
        setClock(date) { clock = date }
        async cleanupGuests() {
          await super.alarm()
          return this.ctx.storage.sql.exec("SELECT COUNT(*) AS remaining FROM guest_attempts").one().remaining
        }
      }
      export default {
        async fetch(req, env) {
          const [date, method, ...args] = await req.json()
          clock = date
          const stub = env.DIRECTORY.getByName('test')
          await stub.setClock(date)
          try {
            const result = method === 'dayKey' ? dayKey() : await stub[method](...args)
            return Response.json(result ?? null)
          } catch (e) {
            return Response.json({ message: e.message }, { status: 400 })
          }
        }
      }`
  const mf = new Miniflare({
    cf: false,
    workers: [
      {
        config: {
          name: 'account-test',
          compatibilityDate: '2026-12-17',
          manifest: { mainModule: 'worker.mjs', modules: { 'worker.mjs': { type: 'esm', contents } } },
          env: { DIRECTORY: { type: 'durable-object', worker: 'account-test', exportName: 'TestAccounts' } },
          exports: { TestAccounts: { type: 'durable-object', storage: 'sqlite' } },
        },
      },
    ],
  })
  t.after(() => mf.dispose())
  let clock = '2026-03-28T23:00:00Z' // 00:00 on Sunday in Zurich
  async function rpc<T>(method: keyof Accounts | 'dayKey' | 'cleanupGuests', ...args: unknown[]): Promise<T> {
    const response = await mf.dispatchFetch('https://test.local/', {
      method: 'POST',
      body: JSON.stringify([clock, method, ...args]),
    })
    const body = await response.json()
    if (!response.ok) throw new Error((body as { message: string }).message)
    return body as T
  }
  const register = (name: string) => rpc<Auth>('register', name, 'Test mit längerem Passwort')
  const profile = (auth: Auth) => rpc<Profile>('profile', auth.token)
  const day = '2026-03-29'
  assert.equal(await rpc('dayKey'), day)
  await assert.rejects(register('-Noah'), /Buchstaben oder einer Ziffer/)
  const a = await register('Zoë')
  const b = await register('Noah')
  const c = await register('Cian')
  const d = await register('Lea')
  assert.equal(a.profile.coins, 30)
  assert.equal(a.profile.unlocked, 1)
  await assert.rejects(register('ZOE\u0308'), /Spiel: Dieser Name/)
  await assert.rejects(rpc('login', 'Zoë', 'falsches Passwort'), /Spiel: Name oder Passwort/)
  const session = await rpc<Auth>('login', 'ZOË', 'Test mit längerem Passwort')
  assert.equal(session.profile.id, a.profile.id)
  assert.notEqual(session.token, a.token)
  await rpc('logout', session.token)
  await assert.rejects(profile(session), /erneut an/)
  await assert.rejects(rpc('avatar', a.token, 1), /gesperrt/)
  await rpc('friend', a.token, 'Noah')
  await rpc('friend', a.token, 'Noah')
  assert.deepEqual((await profile(b)).incoming, ['Zoë'])
  assert.deepEqual((await profile(a)).outgoing, ['Noah'])
  assert.deepEqual((await profile(a)).friends, [])
  await rpc('friend', b.token, 'Zoë')
  assert.equal((await profile(a)).friends[0].name, 'Noah')

  const ids = [a.profile.id, b.profile.id, c.profile.id]
  const reserve = (code: string, players = ids) => rpc<Record<string, number>>('reserve', day, code, players)
  const balances = await reserve('ABC23')
  assert.equal(balances[ids[0]], 30)
  assert.deepEqual(await reserve('ABC23'), balances)
  assert.equal((await profile(a)).todayRoom, 'ABC23')
  await assert.rejects(reserve('ABC24', [d.profile.id, ...ids]), /schon gestartet/)
  assert.equal((await profile(d)).playedToday, false, 'no partial reservation on conflict')
  const results = ids.map((id, i) => ({
    id,
    points: 8,
    hits: 1,
    fooled: 1,
    coins: 38,
    completed: i !== 2,
  }))
  const finish = () => rpc('finish', day, 'ABC23', results)
  const invalid = results.map((r, i) => (i === 2 ? { ...r, coins: -1 } : r))
  await assert.rejects(rpc('finish', day, 'ABC23', invalid), /Ungültige Wertung/)
  assert.equal((await profile(a)).coins, 30, 'no partial settlement on invalid final entry')
  await finish()
  await finish()
  const settled = await profile(a)
  assert.equal(settled.playedToday, true)
  assert.equal(settled.todayRoom, undefined)
  assert.equal(settled.coins, 43)
  assert.equal(settled.weekPoints, 8)
  assert.equal(settled.streak, 1)
  assert.equal(settled.games, 1)
  assert.equal(settled.unlocked, 2)
  assert.equal((await profile(c)).coins, 38)
  assert.equal((await profile(c)).streak, 0)
  await rpc('avatar', a.token, 1)
  assert.equal((await profile(b)).friends[0].avatar, 1)
  assert.equal((await profile(b)).friends[0].weekPoints, 8)
  await rpc('removeFriend', a.token, 'Noah')
  assert.deepEqual((await profile(b)).friends, [])
  await assert.rejects(reserve('ABC25'), /schon gestartet/)

  clock = '2026-03-29T21:59:59Z'
  assert.equal(await rpc('dayKey'), day)
  clock = '2026-03-29T22:00:00Z' // Monday now starts at 22:00 UTC
  assert.equal(await rpc('dayKey'), '2026-03-30')
  const monday = await profile(a)
  assert.equal(monday.playedToday, false)
  assert.equal(monday.weekPoints, 0)
  assert.equal(monday.streak, 1)
  await rpc('reserve', '2026-03-30', 'XYZ89', ids)
  await rpc('finish', '2026-03-30', 'XYZ89', results)
  assert.equal((await profile(a)).streak, 2)
  assert.equal((await profile(a)).points, 16)
  clock = '2026-04-01T10:00:00Z'
  assert.equal((await profile(a)).streak, 0)
  clock = '2026-05-01T10:00:00Z'
  await assert.rejects(profile(a), /erneut an/)

  // Use future dates so the real alarm timer will not run ahead of our mock clock.
  clock = '2099-06-01T21:59:59Z'
  const guests = ['a', 'b', 'c'].map((char) => 'guest-' + char.repeat(64))
  const reserveGuests = (room: string, seats = guests) =>
    rpc('reserve', '2099-06-01', room, seats, ['Zoë', 'Noah', 'Cian'])
  const races = await Promise.allSettled([reserveGuests('ABCDE'), reserveGuests('FGHJK')])
  assert.equal(races.filter((result) => result.status === 'fulfilled').length, 1)
  const extra = 'guest-' + 'd'.repeat(64)
  await assert.rejects(reserveGuests('MNPRS', [extra, ...guests.slice(1)]), /schon gestartet/)
  assert.deepEqual(await rpc('guestStatus', extra), { playedToday: false })
  await assert.rejects(rpc('guestStatus', a.profile.id), /Ungültige Gastkennung/)
  clock = '2099-06-01T22:00:00Z'
  assert.deepEqual(await rpc('guestStatus', guests[0]), { playedToday: false })
  assert.equal(await rpc('cleanupGuests'), 3)
  await rpc('reserve', '2099-06-02', 'CMKL3', guests, ['Zoë', 'Noah', 'Cian'])
  clock = '2099-06-03T00:00:00Z'
  assert.equal(await rpc('cleanupGuests'), 3)
  clock = '2099-06-04T00:00:00Z'
  assert.equal(await rpc('cleanupGuests'), 0)
})
