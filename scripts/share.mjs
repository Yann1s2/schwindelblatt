// Take a deterministic snapshot of the built game. No live server, account or room is involved.
import { chromium } from '@playwright/test'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve, sep } from 'node:path'

const dist = resolve('dist')
const width = 1200,
  height = 630
const site = new URL(process.env.SITE_URL || 'https://schwindelblatt.pages.dev')
if (site.protocol !== 'https:' || site.origin + '/' !== site.href)
  throw new Error('SITE_URL muss eine HTTPS-Adresse ohne Pfad sein.')

async function render() {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
      locale: 'de-CH',
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    })
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      if (url.origin !== site.origin) return route.abort()
      if (url.pathname === '/api/session')
        return route.fulfill({ json: { profile: null, guest: { playedToday: false } } })
      const path = resolve(dist, url.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(url.pathname))
      if (!path.startsWith(dist + sep) || url.pathname.startsWith('/api/')) return route.abort()
      try {
        await route.fulfill({ path })
      } catch {
        errors.push('Fehlende Datei ' + url.pathname)
        await route.abort()
      }
    })
    await page.goto(site.href)
    const art = page.locator('[data-share-art]')
    await art.waitFor({ timeout: 8000 })
    await page.addStyleTag({ path: 'scripts/share.css' })
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].filter((el) => el.offsetWidth).map((el) => el.decode()))
    })
    const details = await art.evaluate(
      (node, { height }) => {
        const size = node.getBoundingClientRect()
        // Keep a taller logo or replacement mascot inside the safe square.
        node.style.scale = String(Math.min(1, (height - 60) / size.height, (height - 60) / size.width))
        return {
          title: document.title,
          description: document.querySelector('meta[name="description"]')?.content,
          alt: node.dataset.shareArt,
        }
      },
      { height },
    )
    const bounds = await art.boundingBox()
    if (!bounds || bounds.height < 100 || bounds.y < 0 || bounds.y + bounds.height > height)
      throw new Error('Das Startmotiv passt nicht in die Linkvorschau. Bitte scripts/share.css prüfen.')
    if (errors.length) throw new Error(errors.join('\n'))
    for (const quality of [92, 86, 80, 74]) {
      const jpeg = await page.screenshot({ type: 'jpeg', quality, animations: 'disabled' })
      if (jpeg.length <= 290000) return { jpeg, details }
    }
    throw new Error('Vorschaubild zu gross.')
  } finally {
    await browser.close()
  }
}

const { jpeg, details } = await render()
const version = createHash('sha256').update(jpeg).digest('hex').slice(0, 12)
const image = new URL('/share.jpg?v=' + version, site).href
const file = resolve(dist, 'index.html')
const html = (await readFile(file, 'utf8')).replace(/\s*<!-- share:start -->[\s\S]*?<!-- share:end -->/, '')
function attribute(value) {
  if (!value?.trim()) throw new Error('Titel, Beschreibung oder Alternativtext für die Vorschau fehlen.')
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}
const title = attribute(details.title)
const description = attribute(details.description)
const alt = attribute(details.alt)
const meta = `
    <!-- share:start -->
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="de_CH" />
    <meta property="og:site_name" content="Schwindelblatt" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${site.href}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:secure_url" content="${image}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="${width}" />
    <meta property="og:image:height" content="${height}" />
    <meta property="og:image:alt" content="${alt}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${image}" />
    <meta name="twitter:image:alt" content="${alt}" />
    <meta name="share-version" content="${version}" />
    <link rel="image_src" href="${image}" />
    <!-- share:end -->`
if (!html.includes('</title>')) throw new Error('Titel fehlt in index.html.')
await writeFile(resolve(dist, 'share.jpg'), jpeg)
await writeFile(
  file,
  html.replace('</title>', () => '</title>' + meta),
)
console.log('Linkvorschau:', image, jpeg.length, 'Bytes')
