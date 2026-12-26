// Start Vite and Wrangler first. Every participant has a separate cookie jar.
import { chromium, webkit } from '@playwright/test'
import assert from 'node:assert/strict'
const base = new URL(process.argv[2] || 'http://127.0.0.1:5173')
const browser = await (process.env.WEBKIT ? webkit : chromium).launch()
const errors = []
async function page(width = 393, height = 852) {
  const p = await browser.newPage({
    viewport: { width, height },
    reducedMotion: width === 320 ? 'reduce' : 'no-preference',
    locale: 'de-CH',
  })
  p.setDefaultTimeout(10500)
  p.on('pageerror', (err) => errors.push(err.message))
  return p
}
const btn = (p, name) => p.getByRole('button', { name, exact: true })
async function fits(p) {
  const overflow = await p.evaluate(() =>
    Array.from(
      document.querySelectorAll('input,textarea,button,select,.seat,.rank,.balance,.scene,.prompt,.truth'),
    )
      .filter((el) => {
        const { left, right, width } = el.getBoundingClientRect()
        return width && (left < -2 || right > window.innerWidth + 2)
      })
      .map((el) => el.className),
  )
  assert.deepEqual(overflow, [])
}
async function testDebug() {
  const p = await page(320, 640)
  const network = []
  p.on('request', (r) => {
    if (r.url().includes('/api/')) network.push(new URL(r.url()).pathname)
  })
  p.on('websocket', (ws) => {
    if (ws.url().includes('/api/')) network.push('socket')
  })
  await p.goto(new URL('/?debug=1', base).href)
  await btn(p, 'Pause').click()
  const time = await p.locator('.timer').textContent()
  await p.waitForTimeout(1150)
  assert.equal(await p.locator('.timer').textContent(), time)
  await fits(p)
  await p.locator('#lie').fill('Mein Entwurf')
  await btn(p, 'Rangliste öffnen').click()
  assert.equal(await p.locator('dialog .scores li').count(), 4)
  await btn(p, 'Zurück zur Runde').click()
  assert.equal(await p.locator('#lie').inputValue(), 'Mein Entwurf')
  await p.locator('#lie').fill('Hilfsarbeiter')
  await p.locator('.composer .btn').click()
  await p.getByRole('alert').waitFor()
  await p.locator('#lie').fill('Ein Werkzeug zum Glätten von Buchrücken')
  await p.locator('#lie').press('Enter')
  await p.locator('.option.own').waitFor()
  assert.equal(await p.locator('.option.own').isDisabled(), true)
  await p.getByText('Ein Gehilfe für einfache Arbeiten', { exact: true }).click()
  await btn(p, '5').click()
  await btn(p, 'Tipp abgeben').click()
  await p.getByText('+9 Bluffpunkte').waitFor()
  await p.locator('.race .self .score-gain').filter({ hasText: '+14' }).waitFor()
  await btn(p, 'Alle Plätze').click()
  await p.locator('dialog .standings-note').filter({ hasText: 'Du führst!' }).waitFor()
  await p.keyboard.press('Escape')
  await p.locator('.breakdown summary').click()
  await p.getByText('+19 Münzen').waitFor()
  await fits(p)
  await btn(p, 'Weiter').click()
  await p.locator('.debug-actions select').selectOption('5')
  await p.locator('.playtop').getByText('Runde 6 von 6').waitFor()
  await btn(p, 'Fortsetzen').click()
  for (let n = 0; n < 3; n++) await btn(p, 'Phase überspringen').click()
  await p.locator('.end').waitFor()
  await p.locator('.podium .rank-1').first().waitFor()
  await btn(p, 'Noch einmal testen').click()
  await p.getByText('Was ist ein Kalfaktor?').waitFor()
  await btn(p, 'Neu starten').click()
  assert.deepEqual(network, [])
  assert.deepEqual(await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('sb:'))), [])
  await btn(p, 'Debug-Modus beenden').click()
  await p.locator('.join').waitFor()
  await fits(p)
  await p.locator('.debug-entry').click()
  await p.locator('.debug-strip').waitFor()
  await p.goBack()
  await p.locator('.home').waitFor()
  await p.close()
  console.log('Debug, Pause, lokaler Abgleich, Botstimmen, Einsatz, Sprünge, Neustart und Zurück OK')
}
async function multiplayer(daily) {
  const size = Number(process.env.PLAYERS || 3)
  const players = await Promise.all(
    Array.from({ length: size }, (_, i) => page(i === 1 ? 320 : i === 2 ? 1180 : 393, i === 1 ? 640 : 852)),
  )
  const host = players[0]
  const all = (fn) => Promise.all(players.map(fn))
  // Inspect the payload locally without sharing to another app or changing the clipboard.
  await host.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: async ({ url }) => {
        window.shared = url
      },
    })
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (url) => {
          window.copied = url
        },
      },
    })
  })
  await host.goto(base.href)
  await btn(host, 'Spielregeln').click()
  await btn(host, 'Schliessen').first().click()
  await btn(host, 'Raum erstellen').click()
  if (daily) await btn(host, 'Daily').click()
  else await host.getByRole('switch').click()
  await btn(host, 'Raum öffnen').click()
  await host.locator('.code').waitFor()
  const code = (await host.locator('.code').textContent()).trim()
  assert.match(code, /^[A-Z2-9]{5}$/)
  await btn(host, 'Einladungslink kopieren').click()
  await btn(host, 'Einladung teilen').click()
  const invitation = await host.evaluate(() => ({
    copied: window.copied,
    shared: window.shared,
    version: document.querySelector('meta[name="share-version"]')?.content,
  }))
  assert.equal(invitation.copied, host.url())
  assert.equal(invitation.shared, host.url())
  assert.equal(new URL(host.url()).searchParams.get('v'), invitation.version ?? null)
  await all(async (p, i) => {
    if (i === 0) return
    await p.goto(i === 1 ? host.url() : base.href)
    if (i === 1) await btn(p, 'Zufälligen Namen wählen').click()
    else {
      await p.getByLabel('Dein Name', { exact: true }).fill('Testgast' + i)
      await p.getByLabel('Raumcode', { exact: true }).fill(host.url())
    }
    assert.equal(await p.getByLabel('Raumcode', { exact: true }).inputValue(), code)
    await btn(p, 'Mitspielen').click()
    await p.locator('.lobby').waitFor()
  })
  await btn(host, 'Partie starten').waitFor()
  await all(fits)
  await btn(host, 'Partie starten').click()
  await all((p) => p.locator('#lie').waitFor())
  await players[1].reload()
  await players[1].locator('#lie').waitFor()
  if (daily) {
    const cookie = (await players[1].context().cookies()).find((c) => c.name === 'sb_guest')
    assert.ok(cookie?.httpOnly && cookie.sameSite === 'Lax')
    if (base.protocol === 'https:') assert.ok(cookie.secure)
    await players[1].goto(base.href)
    await btn(players[1], 'Tagesausgabe fortsetzen').click()
    await players[1].locator('#lie').waitFor()
  }
  for (let r = 1; r <= 6; r++) {
    await all(async (p, i) => {
      await p
        .locator('.playtop')
        .getByText('Runde ' + r + ' von 6')
        .waitFor()
      await p
        .locator('#lie')
        .fill('Der Regenschirm der Königin ' + (i + 1) + (size > 3 ? 'x'.repeat(69) : ''))
      await p.locator('.composer .btn').click()
      await p.locator('.option.own').waitFor()
      assert.equal(await p.locator('.option.own').isDisabled(), true)
    })
    await all(fits)
    await all(async (p, i) => {
      await p
        .locator('.option:not(.own)')
        .filter({ hasText: 'Königin ' + (((i + 1) % size) + 1) })
        .click()
      await btn(p, 'Tipp abgeben').click()
      await p.getByText('+3 Bluffpunkte').waitFor()
    })
    await all(fits)
    await host.locator('.advance').click()
  }
  await all((p) => p.locator('.end').waitFor())
  await all(fits)
  if (daily) await host.getByText('Tagesausgabe abgeschlossen.', { exact: false }).waitFor()
  else {
    await btn(host, 'Revanche im selben Raum').click()
    await all((p) => p.locator('.lobby').waitFor())
  }
  await all((p) => p.close())
  console.log(
    size +
      ' Gäste, ' +
      (daily ? 'Daily mit Fortsetzung' : 'Party mit Revanche') +
      ', Einladungen, Reload, 6 Runden und Rangliste OK',
  )
}
try {
  await testDebug()
  if (process.env.MODE === 'daily' || process.env.MODE === 'all') await multiplayer(true)
  if (process.env.MODE === 'party' || process.env.MODE === 'all') await multiplayer(false)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
