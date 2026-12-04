// Open the built site in a real browser, the way GitHub Pages will serve it, and fail on anything broken:
//   node scripts/film-smoke.mjs [--dist dist] [--also public] [--out dir] [--live] [--throttle] [--only /join/,/minigames/]
//                               [--all] [--no-home-engines]   (--only may name any address, /film/planes/ too)
// The old site (/old/, docs/OLD-SITE.md): its film home and three pages opened directly start with 0 errors, say
// noindex, claim their own address and link nowhere outside /old/ but the mini games; from /old/ the menu opens each
// page and the logo brings the film home back, all in the page and under /old/, and back and forward stay there.
// --all adds every old address too.
// For each page (the home, film pages, an old address, a scene's page, the mini games, a game, the admin):
// every request the page makes (none may fail), console errors, whether the home, the film site or the game really
// started, and a screenshot. On the home (src/home/): every fish of the instrument (#dial) takes the page to its place,
// and "Deal a hand" deals (the calculator runs and shows its result), in desktop Chromium and again in tablet and
// phone WebKit (--no-home-engines: Chromium only). From a film page, going home (the router, as the logo and the menu
// do, and a link to /) is a real page load of the home, not the film's own home. --all: every film address and every
// game too. Then every link and asset the pages name is fetched once (nothing may 404).
// --live      also shoot the same game pages on https://cornellcgs.org and report how much the pictures differ
// --throttle  the first screen of / on a throttled phone line (Lighthouse's mobile preset: 150 ms, 1.6 Mbps, 4x CPU):
//             bytes and requests before fcp (the inline loader's paper and name), boot (the inline loader steps
//             aside), live (the opening, a clock part, is running), lcp, and ready (the first scroll scene is live)
// Exit 1 when something failed. Playwright: the repo's, else the Codex runtime's (CGS_PLAYWRIGHT_MODULE to override).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { startPages } from './pages-serve.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d }
const flag = (k) => argv.includes(k)
const DIST = path.resolve(opt('--dist', path.join(REPO, 'dist')))
const ALSO = opt('--also', null)
const OUT = path.resolve(opt('--out', path.join(REPO, 'output/film-smoke')))
const CODEX_PLAYWRIGHT = process.env.CGS_PLAYWRIGHT_MODULE || '/Users/eric/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'
async function playwright() {
  try { return await import('playwright') } catch { /* not installed here */ }
  if (fs.existsSync(CODEX_PLAYWRIGHT)) return import(pathToFileURL(CODEX_PLAYWRIGHT).href)
  throw new Error('Playwright was not found: set CGS_PLAYWRIGHT_MODULE to its index.mjs')
}

const ROUTES = JSON.parse(fs.readFileSync(path.join(REPO, 'src/film-routes.json'), 'utf8'))
const PAGES = [
  { path: '/', kind: 'home' },
  { path: '/join/', kind: 'film' },
  { path: '/contact/', kind: 'film' },
  { path: '/film/poker/', kind: 'film' },
  { path: '/minigames/', kind: 'game' },
  { path: '/minigames/inkMaze/', kind: 'game' },
  { path: '/admin/', kind: 'admin' },
  // the old site (docs/OLD-SITE.md): its film home, and three of its pages opened directly
  { path: '/old/', kind: 'film', old: true },
  { path: '/old/ourTeam/', kind: 'film', old: true },
  { path: '/old/contact/', kind: 'film', old: true },
  { path: '/old/film/poker/', kind: 'film', old: true },
]
if (flag('--all') || String(opt('--only', '')).split(',').some((u) => u && !PAGES.some((x) => x.path === u))) {
  for (const p of ROUTES.film) if (!PAGES.some((x) => x.path === `/${p.path}/`)) PAGES.push({ path: `/${p.path}/`, kind: 'film' })
  for (const g of Object.values(ROUTES.games)) if (!PAGES.some((x) => x.path === `/${g}/`)) PAGES.push({ path: `/${g}/`, kind: 'game' })
}
if (flag('--all')) for (const p of [...ROUTES.film]) if (!PAGES.some((x) => x.path === `/old/${p.path}/`)) PAGES.push({ path: `/old/${p.path}/`, kind: 'film', old: true })
// --only may name any address: one not listed above is a film page (a scene's page, /film/<slot>/)
for (const u of String(opt('--only', '')).split(',').filter(Boolean)) if (!PAGES.some((x) => x.path === u)) PAGES.push({ path: u, kind: 'film', old: u.startsWith('/old/') })
const only = opt('--only', null)
const pages = only ? PAGES.filter((p) => only.split(',').includes(p.path)) : PAGES
fs.mkdirSync(OUT, { recursive: true })

const { chromium } = await playwright()
const launch = () => chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }).catch(() => chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }))
const server = await startPages({ dir: DIST, also: ALSO })
const failures = []
const fail = (m) => { failures.push(m); console.log('  FAIL ' + m) }
const browser = await launch()
const report = { server: server.url, pages: [] }
const sameOrigin = (u) => u.startsWith(server.url)

async function visit(page, url, kind) {
  const reqs = []
  const errors = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('requestfinished', async (r) => { const res = await r.response(); reqs.push({ url: r.url(), status: res ? res.status() : 0 }) })
  page.on('requestfailed', (r) => reqs.push({ url: r.url(), status: 0, failure: r.failure() && r.failure().errorText }))
  const t0 = Date.now()
  await page.goto(url, { waitUntil: 'load', timeout: 60000 })
  let started = null
  if (kind === 'film') {
    started = await page.waitForFunction(() => window.__site && (window.__site.film || window.__site.calm), null, { timeout: 30000 }).then(() => true, () => false)
    await page.waitForTimeout(6000)
  } else if (kind === 'home') {
    started = await page.waitForFunction(() => typeof window.__dial === 'function' && document.querySelectorAll('#dial button').length === document.querySelectorAll('[data-place]').length, null, { timeout: 30000 }).then(() => true, () => false)
    await page.waitForTimeout(3600)
  } else {
    started = await page.waitForFunction(() => { const r = document.getElementById('root'); return r && r.children.length > 0 }, null, { timeout: 30000 }).then(() => true, () => false)
    await page.waitForTimeout(3000)
  }
  const state = await page.evaluate(() => ({
    title: document.title,
    boot: document.documentElement.classList.contains('boot'),
    calm: document.documentElement.classList.contains('calm'),
    host: (document.querySelector('meta[name="cgs-host"]') || {}).content || null,
    robots: (document.querySelector('meta[name="robots"]') || {}).content || null,
    canonical: (document.querySelector('link[rel="canonical"]') || {}).href || null,
    canvases: document.querySelectorAll('canvas').length,
    film: window.__cgsFilm || null,
    route: window.__site && window.__site.router ? window.__site.router.current : null,
    words: !!document.querySelector('#words'),
    links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
    assets: [...document.querySelectorAll('link[href],script[src],img[src],source[src]')].map((e) => e.getAttribute('href') || e.getAttribute('src')),
  }))
  return { reqs, errors, started, state, ms: Date.now() - t0 }
}

/** The home's own working parts: each fish of the instrument reaches its place; "Deal a hand" deals. -> [problems] */
async function homeWorks(page, { touch = false } = {}) {
  const bad = []
  // console errors while the fish swim and the cards are dealt count too
  const onConsole = (m) => { if (m.type() === 'error') bad.push('console: ' + m.text().slice(0, 300)) }
  const onError = (e) => bad.push('pageerror: ' + String(e.message).slice(0, 300))
  page.on('console', onConsole); page.on('pageerror', onError)
  const ev = (f, a) => page.evaluate(f, a)
  const top = (k) => ev((k) => { let y = 0, e = document.querySelector(`[data-place="${k}"]`); while (e) { y += e.offsetTop; e = e.offsetParent } return y }, k)
  const n = await ev(() => document.querySelectorAll('[data-place]').length)
  if (n < 2) return ['the home has no places ([data-place])']
  const tap = async (x, y) => { if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y) }
  const reached = []
  for (let k = 0; k < n; k++) {
    const from = (k + 2) % n || 1
    await ev((y) => scrollTo(0, y), from === 0 ? 0 : await top(from))
    await page.waitForTimeout(700)
    const b = await ev((k) => { const r = document.querySelectorAll('#dial button')[k].getBoundingClientRect(); return [r.right - Math.min(14, r.width / 2), r.top + r.height / 2] }, k)
    await tap(b[0], b[1])
    const t = k === 0 ? 0 : await top(k)
    const ok = await page.waitForFunction(([t, k]) => Math.abs(scrollY - t) < 6 && window.__dial().cur === k && !document.body.classList.contains('travel'), [t, k], { timeout: 6000, polling: 100 }).then(() => true, () => false)
    // (arrived: in place, the instrument says so, and the page's travel is over, else the next scroll is overruled)
    if (!ok) bad.push(`the fish of place ${k} did not take the page there (scrollY ${await ev(() => scrollY)}, place at ${t}, instrument at ${(await ev(() => window.__dial())).cur})`)
    else reached.push(k)
  }
  // Deal a hand: the first deal starts when its place is reached, then "Deal again" deals another
  const t3 = await top(3)
  await ev((y) => scrollTo(0, y - 10), t3); await page.waitForTimeout(200); await ev((y) => scrollTo(0, y), t3)
  let dealt = await page.waitForFunction(() => window.__dealt, null, { timeout: 15000 }).then(() => true, () => false)
  if (!dealt) bad.push('"Deal a hand" did not deal when its place was reached')
  else {
    await ev(() => { window.__dealt = null; document.querySelector('#deal .again').click() })
    dealt = await page.waitForFunction(() => window.__dealt, null, { timeout: 15000 }).then(() => true, () => false)
    const d = dealt ? await ev(() => ({ d: window.__dealt, q: window.__deal() })) : null
    if (!dealt) bad.push('"Deal again" did not deal')
    else if (!(d.d.deals > 0) || d.q.final == null || (d.q.final * 100).toFixed(1) + '%' !== d.d.shown) bad.push(`the dealt hand's result does not add up: ${JSON.stringify(d)}`)
    else console.log(`  home: deal again -> ${d.d.shown} over ${d.d.deals} hands`)
  }
  console.log(`  home: the fish reached ${reached.length} of ${n} places`)
  page.off('console', onConsole); page.off('pageerror', onError)
  return bad
}

console.log(`film-smoke: ${DIST}${ALSO ? ' + ' + ALSO : ''} at ${server.url}`)
// Cloudflare's own trace address (the loading screen's terminal asks it for the visitor's address) exists only behind
// Cloudflare: a local preview answers 404 for it, which is expected, not a fault
const cfOnly = (u) => !/cornellcgs\.org/.test(server.url) && /\/cdn-cgi\/trace$/.test(u.split('?')[0])
const linkSet = new Set()
for (const p of pages) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const r = await visit(page, server.url.replace(/\/$/, '') + p.path, p.kind)
  const shot = path.join(OUT, (p.path.replace(/\//g, '_').replace(/^_|_$/g, '') || 'home') + '.png')
  await page.screenshot({ path: shot })
  // Google's sign-in button refuses any origin but cornellcgs.org's: on a local preview that is expected, not a fault
  const localOnly = (u) => !/cornellcgs\.org/.test(server.url) && /^https:\/\/accounts\.google\.com\/gsi\//.test(u)
  // a blob: address is one of the page's own files already in memory (env.asset): a browser aborting its first read of
  // a film there (it reads the start, then asks again by range) is not a missing file
  const bad = r.reqs.filter((q) => (q.status === 0 || q.status >= 400) && !/^(blob|data):/.test(q.url) && !localOnly(q.url) && !cfOnly(q.url))
  if (r.reqs.some((q) => q.status === 404 && cfOnly(q.url))) { const i = r.errors.findIndex((e) => /status of 404/.test(e)); if (i >= 0) r.errors.splice(i, 1) }
  r.errors = r.errors.filter((e) => !/GSI_LOGGER\]: The given origin is not allowed/.test(e) && !(/status of 403/.test(e) && r.reqs.some((q) => q.status === 403 && localOnly(q.url))))
  r.reqs = r.reqs.filter((q) => !/^(blob|data):/.test(q.url)) // env.asset's blob URLs are the page's own files
  const local = r.reqs.filter((q) => sameOrigin(q.url))
  console.log(`${p.path} [${p.kind}] ${r.started ? 'started' : 'DID NOT START'}; ${local.length} requests here, ${r.reqs.length - local.length} elsewhere; title "${r.state.title}"; ${r.state.canvases} canvas; ${r.errors.length} console errors`)
  if (!r.started) fail(`${p.path}: the ${p.kind === 'film' ? 'film site' : 'app'} did not start`)
  for (const q of bad) fail(`${p.path}: ${q.status || q.failure} ${q.url}`)
  for (const e of r.errors) fail(`${p.path}: console: ${e.slice(0, 300)}`)
  if (p.kind === 'film' && r.state.host !== 'live') fail(`${p.path}: no <meta name="cgs-host" content="live">`)
  if (p.kind === 'home') {
    if (r.state.film || r.state.host) fail(`${p.path}: the home carries the film site (host meta or window.__cgsFilm)`)
    if (await page.evaluate(() => document.querySelectorAll('video').length)) fail(`${p.path}: the home has a <video>`)
    if (r.started) for (const b of await homeWorks(page)) fail(`${p.path} (Chromium): ${b}`)
  }
  if (p.kind === 'film') {
    // the old site's pages are noindex, claim their own address, and run the film under /old/; the root's are not
    const st = r.state
    if (p.old) {
      if (st.robots !== 'noindex') fail(`${p.path}: no <meta name="robots" content="noindex">`)
      if (!st.canonical || !new URL(st.canonical).pathname.startsWith('/old/')) fail(`${p.path}: its canonical ${st.canonical} is not under /old/`)
      if (!st.film || st.film.base !== '/old/') fail(`${p.path}: the film did not start with the base /old/ (${JSON.stringify(st.film)})`)
      const out = r.state.links.filter((h) => h.startsWith('/') && !/^\/(old|minigames|film)\//.test(h))
      if (out.length) fail(`${p.path}: links that leave /old/: ${[...new Set(out)].slice(0, 8).join(' ')}`)
    } else if (st.robots && /noindex/.test(st.robots)) fail(`${p.path}: a page of the site says noindex`)
    else if (st.film && st.film.base !== '/') fail(`${p.path}: the film started with the base ${st.film.base}`)
  }
  if (p.path === '/old/' && r.started) {
    // inside the old site: the menu reaches each page and the logo returns to /old/, all in the page (no reload, never
    // leaving /old/); back and forward stay inside too
    await page.evaluate(() => { window.__stay = 1 })
    const items = await page.evaluate(() => [...document.querySelectorAll('[data-chrome] a.mn-item, [data-chrome] a.mn-join')].map((a) => a.getAttribute('href')))
    if (items.length < 5) fail(`/old/: the menu has ${items.length} page links`)
    const seen = []
    const pageErrors = []
    const onErr = (e) => pageErrors.push(String(e.message || e).slice(0, 200))
    page.on('pageerror', onErr)
    for (const h of [...new Set(items)]) {
      if (!h.startsWith('/old/')) { fail(`/old/: the menu links to ${h}, outside /old/`); continue }
      // a real click; while the film's loading screen still covers the bar, the same click on the link itself
      await page.locator(`[data-chrome] a[href="${h}"]`).first().click({ timeout: 5000 }).catch(() => page.evaluate((h) => document.querySelector(`[data-chrome] a[href="${h}"]`).click(), h))
      const ok = await page.waitForFunction((h) => location.pathname === h && window.__stay === 1 && window.__site.router.current.name !== 'film', h, { timeout: 15000 }).then(() => true, () => false)
      const at = await page.evaluate(() => ({ path: location.pathname, stay: window.__stay === 1, route: window.__site && window.__site.router.current }))
      if (!ok) fail(`/old/: the menu's ${h} did not open its page inside the old site (${JSON.stringify(at)})`)
      else seen.push(`${h} -> ${at.route.path}`)
      const canon = await page.evaluate(() => document.querySelector('link[rel="canonical"]').href)
      if (new URL(canon).pathname !== h) fail(`/old/: on ${h} the canonical says ${canon}`)
      await page.waitForTimeout(1200)
    }
    await page.locator('[data-chrome] a.mn-brand').first().click({ timeout: 5000 }).catch(() => page.evaluate(() => document.querySelector('[data-chrome] a.mn-brand').click()))
    const home = await page.waitForFunction(() => location.pathname === '/old/' && window.__stay === 1 && window.__site.router.current.name === 'film', null, { timeout: 15000 }).then(() => true, () => false)
    if (!home) fail(`/old/: the logo did not bring the film home back at /old/ (${await page.evaluate(() => location.pathname)})`)
    await page.waitForTimeout(1500)
    await page.goBack({ timeout: 15000 }).catch(() => null)
    const back = await page.waitForFunction((h) => location.pathname === h && window.__stay === 1, items[items.length - 1], { timeout: 10000 }).then(() => true, () => false)
    if (!back) fail(`/old/: back did not return to ${items[items.length - 1]} inside the old site (${await page.evaluate(() => location.pathname)})`)
    await page.waitForTimeout(1200)
    await page.goForward({ timeout: 15000 }).catch(() => null)
    const fwd = await page.waitForFunction(() => location.pathname === '/old/' && window.__stay === 1, null, { timeout: 10000 }).then(() => true, () => false)
    if (!fwd) fail(`/old/: forward did not return to /old/ (${await page.evaluate(() => location.pathname)})`)
    page.off('pageerror', onErr)
    for (const e of pageErrors) fail(`/old/ (walking the menu): pageerror: ${e}`)
    console.log(`  /old/ menu, in the page: ${seen.join(', ')}; logo -> /old/ ${home ? 'ok' : 'FAIL'}; back ${back ? 'ok' : 'FAIL'}; forward ${fwd ? 'ok' : 'FAIL'}`)
  }
  if (p.kind === 'film' && p.path === '/join/') {
    // going home from a film page: the router (logo, menu, "back to start") and a plain link both load the home itself
    for (const how of ['router', 'link']) {
      await page.evaluate(() => { window.__notReloaded = 1 })
      const nav = page.waitForNavigation({ timeout: 15000 }).catch(() => null)
      if (how === 'router') await page.evaluate(() => window.__site.router.go('/'))
      else await page.evaluate(() => { const a = document.createElement('a'); a.href = '/'; a.textContent = 'home'; (document.querySelector('#words') || document.body).appendChild(a); a.click() })
      await nav
      const at = await page.waitForFunction(() => typeof window.__dial === 'function', null, { timeout: 20000 }).then(() => true, () => false)
      const st = await page.evaluate(() => ({ path: location.pathname, same: window.__notReloaded === 1, film: !!window.__cgsFilm }))
      if (!at || st.same || st.film || st.path !== '/') fail(`/join/: going home by the ${how} did not load the home page (${JSON.stringify(st)})`)
      else console.log(`  /join/ -> home by the ${how}: a real page load of the home`)
      if (how === 'router') { await page.goto(server.url.replace(/\/$/, '') + '/join/', { waitUntil: 'load' }); await page.waitForFunction(() => window.__site && (window.__site.film || window.__site.calm), null, { timeout: 30000 }).catch(() => {}); await page.waitForTimeout(1500) }
    }
  }
  if (p.kind === 'game' && r.state.host) fail(`${p.path}: a mini game page carries the film's host meta`)
  for (const h of [...r.state.links, ...r.state.assets]) if (h && !/^(mailto:|tel:|#|javascript:|data:|blob:)/.test(h)) linkSet.add(new URL(h, server.url.replace(/\/$/, '') + p.path).href)
  for (const q of local) linkSet.add(q.url.split('#')[0])
  const hosts = {}
  for (const q of r.reqs.filter((x) => !sameOrigin(x.url))) { const h = new URL(q.url).host; hosts[h] = (hosts[h] || 0) + 1 }
  if (Object.keys(hosts).length) console.log(`  elsewhere: ${Object.entries(hosts).map(([h, n]) => `${h} ${n}`).join(', ')}`)
  report.pages.push({ ...p, started: r.started, requests: local.length, external: hosts, bad, errors: r.errors, state: { ...r.state, links: r.state.links.length, assets: r.state.assets.length }, shot })
  await ctx.close()
}

// the home again in tablet and phone WebKit: 0 console errors, nothing missing, the fish and the dealer work
if (pages.some((p) => p.kind === 'home') && !flag('--no-home-engines')) {
  const { webkit } = await playwright()
  const wk = await webkit.launch()
  for (const [name, o] of [['tablet WebKit', { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1, hasTouch: true }], ['phone WebKit', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }]]) {
    const ctx = await wk.newContext(o)
    const page = await ctx.newPage()
    const r = await visit(page, server.url, 'home')
    const bad = r.reqs.filter((q) => (q.status === 0 || q.status >= 400) && !/^(blob|data):/.test(q.url))
    console.log(`/ [home, ${name}] ${r.started ? 'started' : 'DID NOT START'}; ${r.reqs.length} requests; ${r.errors.length} console errors`)
    if (!r.started) fail(`/ (${name}): the home did not start`)
    for (const q of bad) fail(`/ (${name}): ${q.status || q.failure} ${q.url}`)
    if (r.started) for (const b of await homeWorks(page, { touch: true })) fail(`/ (${name}): ${b}`)
    for (const e of r.errors) fail(`/ (${name}): console: ${e.slice(0, 300)}`)
    await page.screenshot({ path: path.join(OUT, 'home-' + name.split(' ')[0] + '.png') })
    await ctx.close()
  }
  await wk.close()
}

// every address and file the pages name, once (same origin only), as GitHub Pages would answer it
const crawl = { checked: 0, bad: [] }
for (const u of [...linkSet].filter(sameOrigin).filter((u) => !cfOnly(u))) {
  const res = await fetch(u, { method: 'GET', redirect: 'follow' }).catch((e) => ({ status: 0, statusText: String(e) }))
  crawl.checked++
  if (!res.ok) { crawl.bad.push({ url: u, status: res.status }); fail(`crawl: ${res.status} ${u}`) }
  if (res.body) await res.arrayBuffer().catch(() => {})
}
console.log(`crawl: ${crawl.checked} addresses and files the pages name or asked for, ${crawl.bad.length} not found`)
report.crawl = crawl

// the game pages next to the live site
if (flag('--live')) {
  report.live = []
  for (const p of pages.filter((x) => x.kind === 'game')) {
    const shots = {}
    for (const [name, base] of [['local', server.url.replace(/\/$/, '')], ['live', 'https://cornellcgs.org']]) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' })
      const page = await ctx.newPage()
      await page.goto(base + p.path, { waitUntil: 'load', timeout: 60000 })
      await page.waitForFunction(() => { const r = document.getElementById('root'); return r && r.children.length > 0 }, null, { timeout: 30000 }).catch(() => {})
      await page.waitForTimeout(4000)
      shots[name] = path.join(OUT, `cmp${p.path.replace(/\//g, '_')}${name}.png`)
      await page.screenshot({ path: shots[name] })
      await ctx.close()
    }
    const ctx = await browser.newContext()
    const page = await ctx.newPage()
    const diff = await page.evaluate(async ([a, b]) => {
      const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
      const [x, y] = await Promise.all([load(a), load(b)])
      const c = document.createElement('canvas'); c.width = x.width; c.height = x.height
      const g = c.getContext('2d')
      g.drawImage(x, 0, 0); const da = g.getImageData(0, 0, c.width, c.height).data
      g.clearRect(0, 0, c.width, c.height); g.drawImage(y, 0, 0); const db = g.getImageData(0, 0, c.width, c.height).data
      let sum = 0, over = 0
      for (let i = 0; i < da.length; i += 4) { const d = (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2])) / 3; sum += d; if (d > 24) over++ }
      return { mean: sum / (da.length / 4), changed: over / (da.length / 4) }
    }, ['data:image/png;base64,' + fs.readFileSync(shots.local).toString('base64'), 'data:image/png;base64,' + fs.readFileSync(shots.live).toString('base64')])
    await ctx.close()
    console.log(`${p.path} local vs live: mean difference ${diff.mean.toFixed(2)} of 255, ${(diff.changed * 100).toFixed(2)} % of pixels changed by more than 24`)
    report.live.push({ path: p.path, ...diff, shots })
  }
}

// the first screen on a throttled phone line
if (flag('--throttle')) {
  // --throttle desktop: the same marks on a desktop (1440x900) with no throttling, for the 'fast line' budget
  const desktop = opt('--throttle', 'phone') === 'desktop'
  const ctx = await browser.newContext(desktop ? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  if (!desktop) {
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 })
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  }
  const net = new Map()
  cdp.on('Network.requestWillBeSent', (e) => net.set(e.requestId, { url: e.request.url, start: e.timestamp, type: e.type }))
  cdp.on('Network.loadingFinished', (e) => { const r = net.get(e.requestId); if (r) { r.end = e.timestamp; r.bytes = e.encodedDataLength } })
  await page.addInitScript(() => {
    window.__marks = {}
    const t = () => performance.now()
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__marks.fcp = e.startTime }).observe({ type: 'paint', buffered: true })
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__marks.lcp = e.startTime }).observe({ type: 'largest-contentful-paint', buffered: true })
    const watch = () => {
      if (!document.documentElement) return requestAnimationFrame(watch)
      if (window.__marks.boot == null && !document.documentElement.classList.contains('boot')) window.__marks.boot = t()
      const film = window.__site && window.__site.film
      if (film && !window.__marks.sub) { window.__marks.sub = t(); film.on('state', (s) => { if (s.ready && window.__marks.ready == null) window.__marks.ready = t() }) }
      // the opening (the loader, a clock part) is live and running: its p has left 0
      if (film && window.__marks.live == null && film.position && film.position.k === 0 && film.position.p > 0) window.__marks.live = t()
      if (window.__marks.ready == null || window.__marks.boot == null || window.__marks.live == null) setTimeout(watch, 16)
    }
    watch()
  })
  const wall0 = Date.now()
  await page.goto(server.url, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const navStart = await page.evaluate(() => performance.timeOrigin)
  // the film's marks (boot, live, ready) exist only where the film plays; the home (/) has fcp and lcp
  await page.waitForFunction(() => window.__marks && (window.__marks.ready != null || (!window.__site && document.readyState === 'complete' && window.__marks.lcp != null && performance.now() > 4000)), null, { timeout: 90000 }).catch(() => {})
  await page.waitForTimeout(500)
  const marks = await page.evaluate(() => window.__marks)
  const t0 = Math.min(...[...net.values()].map((r) => r.start))
  const upTo = (ms) => { const rs = [...net.values()].filter((r) => r.end != null && (r.end - t0) * 1000 <= ms); return { requests: rs.length, bytes: rs.reduce((n, r) => n + (r.bytes || 0), 0), local: rs.filter((r) => sameOrigin(r.url)).length } }
  const at = {}
  for (const k of ['fcp', 'boot', 'live', 'lcp', 'ready']) if (marks[k] != null) at[k] = { ms: Math.round(marks[k]), ...upTo(marks[k]) }
  const all = [...net.values()].filter((r) => r.end != null)
  const byType = {}
  for (const r of all.filter((r) => marks.ready == null || (r.end - t0) * 1000 <= marks.ready)) { const k = sameOrigin(r.url) ? (r.url.includes('/film/') ? r.url.split('/film/')[1].split('/')[0] : 'page') : new URL(r.url).host; byType[k] = (byType[k] || 0) + (r.bytes || 0) }
  console.log(`${desktop ? 'desktop, no throttling (1440x900 @2x)' : 'throttled (150 ms, 1.6 Mbps, 4x CPU, 390x844 @3x)'}: ${JSON.stringify(at)}`)
  console.log(`  bytes before the opening scene is ready, by where: ${Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / 1e3).toFixed(0)} kB`).join(', ')}`)
  const timeline = [...net.values()].filter((r) => r.end != null).map((r) => ({ url: r.url.replace(server.url, '/'), type: r.type, start: Math.round((r.start - t0) * 1000), end: Math.round((r.end - t0) * 1000), bytes: r.bytes || 0 })).sort((a, b) => a.start - b.start)
  report.throttle = { at, byType, wallMs: Date.now() - wall0, navStart, timeline }
  await page.screenshot({ path: path.join(OUT, desktop ? 'first-screen-desktop.png' : 'throttled-phone.png') })
  await ctx.close()
}

await browser.close()
await server.close()
const notFound = server.log.filter((r) => r.status === 404)
report.notFound = notFound
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1))
console.log(`server: ${server.log.length} requests, ${notFound.length} answered 404${notFound.length ? ': ' + [...new Set(notFound.map((r) => r.url))].slice(0, 12).join(' ') : ''}`)
console.log(failures.length ? `film-smoke: ${failures.length} failure(s); screenshots and report.json in ${OUT}` : `film-smoke: everything loaded; screenshots and report.json in ${OUT}`)
process.exit(failures.length ? 1 : 0)
