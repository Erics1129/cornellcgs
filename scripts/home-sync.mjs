// Bring the home page (the one built file of the redesign's home, with its media/ folder) into this repo:
//   node scripts/home-sync.mjs <folder>        (the folder holds index.html and media/)
//   node scripts/home-sync.mjs <folder> --dry  (say what would change, write nothing)
//
// What it writes (and nothing else):
//   src/home/index.html   the page, rewritten for cornellcgs.org (below). scripts/vite-home.mjs makes dist/index.html
//                         from it at build time (each /home/ file gets ?v=<its hash>, plus the old-address forward).
//   public/home/**        every file of <folder>/media/, same names (served at /home/...). Files already there that the
//                         new media/ no longer has are listed, never deleted.
// What it rewrites in the page:
//   1. media: every relative "media/<file>" (src, href, data-src, srcset, url() in styles, strings in scripts) becomes
//      "/home/<file>"; each must exist in <folder>/media/.
//   2. links: "https://cornellcgs.org/<path>" in the body becomes "/<path>" (root-relative); MAP below sends a path the
//      real site does not have to the one it does; every root-relative link must be a page of the built site
//      (src/film-routes.json, or a file under public/). mailto: and in-page #anchors stay (each anchor must exist).
//   3. head: description and theme-color stay the page's own, the title too when it names the club in full (else
//      "Cornell CGS: Cornell Computational Game Society"); the page's icon, canonical, Open Graph, Twitter
//      and JSON-LD tags (and an "INTEGRATOR" placeholder comment) are replaced by one block: canonical
//      https://cornellcgs.org/, og:url, og:title/description = the page's title/description, and the icons, share
//      picture, site name and JSON-LD of the film home's head (src/film-shell/head.html), so the favicon and the
//      picture are what the home used before.
// It refuses (exit 1, writes nothing) when a medium is missing, a link has no page, an anchor has no target, or the page
// names a <video>, a local path or localhost.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const DRY = argv.includes('--dry')
const SRC = argv.find((a) => !a.startsWith('--'))
const die = (m) => { console.error('home-sync: ' + m); process.exit(1) }
if (!SRC) die('give the folder: node scripts/home-sync.mjs <folder with index.html and media/>')
const FROM = path.resolve(SRC)
const PAGE_IN = path.join(FROM, 'index.html')
const MEDIA_IN = path.join(FROM, 'media')
if (!fs.existsSync(PAGE_IN)) die(`no index.html in ${FROM}`)
if (!fs.existsSync(MEDIA_IN)) die(`no media/ in ${FROM}`)
const PAGE_OUT = path.join(REPO, 'src/home/index.html')
const MEDIA_OUT = path.join(REPO, 'public/home')
const ORIGIN = 'https://cornellcgs.org'
// a path the home links to that the real site does not have -> the address that shows it (none needed so far)
const MAP = {}

const walk = (d, out = []) => { if (!fs.existsSync(d)) return out; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.name.startsWith('.')) continue; if (e.isDirectory()) walk(f, out); else out.push(f) } return out }
const rel = (root, f) => path.relative(root, f).split(path.sep).join('/')
const problems = []
const report = []
let html = fs.readFileSync(PAGE_IN, 'utf8')
const headEnd = html.search(/<\/head>/i)
if (headEnd < 0) die('the page has no </head>')
let head = html.slice(0, headEnd)
let body = html.slice(headEnd)

// ------------------------------------------------------------------------------------------------ 1. media
const mediaFiles = new Set(walk(MEDIA_IN).map((f) => rel(MEDIA_IN, f)))
const usedMedia = new Set()
const mediaRe = /(^|[^\w./-])(?:\.\/)?media\/([\w./-]+?\.(?:jpe?g|png|webp|avif|gif|svg|mp4|webm|json|woff2?))(?=[^\w./-]|$)/g
const media = (s) => s.replace(mediaRe, (m, pre, f) => { usedMedia.add(f); return pre + '/home/' + f })
head = media(head)
body = media(body)
for (const f of usedMedia) if (!mediaFiles.has(f)) problems.push(`the page names media/${f}, which ${MEDIA_IN} does not have`)
report.push(`media: ${usedMedia.size} file(s) named by the page -> /home/: ${[...usedMedia].sort().join(', ')}`)
const unused = [...mediaFiles].filter((f) => !usedMedia.has(f))
if (unused.length) report.push(`media: ${unused.length} file(s) of media/ the page does not name (copied anyway): ${unused.join(', ')}`)

// ------------------------------------------------------------------------------------------------ 2. links
const ROUTES = JSON.parse(fs.readFileSync(path.join(REPO, 'src/film-routes.json'), 'utf8'))
const PAGES = new Set(['/', ...Object.values(ROUTES.games).map((s) => `/${s}/`), ...ROUTES.film.map((p) => `/${p.path}/`), '/admin/'])
const linkMap = []
body = body.replace(/https?:\/\/(?:www\.)?cornellcgs\.org(\/[^"'\s<>)]*)?/g, (m, p) => {
  let to = p || '/'
  const bare = to.split(/[?#]/)[0]
  const fixed = MAP[bare] || MAP[bare.replace(/\/?$/, '/')]
  if (fixed) to = fixed + to.slice(bare.length)
  linkMap.push(`${m} -> ${to}`)
  return to
})
const hrefs = [...body.matchAll(/\bhref\s*=\s*"([^"]*)"/gi)].map((x) => x[1])
const ids = new Set([...html.matchAll(/\bid\s*=\s*"([^"]+)"/g)].map((x) => x[1]))
for (const h of hrefs) {
  if (/^mailto:/i.test(h)) continue
  if (h.startsWith('#')) { if (h.length > 1 && !ids.has(h.slice(1))) problems.push(`the anchor ${h} has no element with that id`); continue }
  if (/^https?:\/\//i.test(h)) { report.push(`link: ${h} (outside the site, left as it is)`); continue }
  if (!h.startsWith('/')) { problems.push(`a relative link the site cannot resolve: ${h}`); continue }
  const p = h.split(/[?#]/)[0]
  if (p.startsWith('/home/')) continue
  if (PAGES.has(p) || PAGES.has(p.replace(/\/?$/, '/'))) continue
  if (fs.existsSync(path.join(REPO, 'public', p))) continue
  problems.push(`the link ${h} is no page of the site (add it to MAP in scripts/home-sync.mjs)`)
}
for (const l of [...new Set(linkMap)]) report.push('link: ' + l)

// ------------------------------------------------------------------------------------------------ 3. head
// the page's own title when it names the club in full, else the site's ("Cornell CGS" alone is too thin for search)
const TITLE = 'Cornell CGS: Cornell Computational Game Society'
const own = ((/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(head) || [])[1] || '').trim()
const title = /Cornell Computational Game Society/.test(own) ? own : TITLE
if (own !== title) report.push(`head: the page's title "${own}" does not name the club in full: "${title}" instead`)
head = /<title\b/i.test(head) ? head.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, () => `<title>${title}</title>`) : head.replace(/(<meta\b[^>]*\bname\s*=\s*"viewport"[^>]*>)/i, `$1\n<title>${title}</title>`)
const desc = (/<meta\b[^>]*\bname\s*=\s*"description"[^>]*\bcontent\s*=\s*"([^"]*)"/i.exec(head) || [])[1]
if (!desc) problems.push('the page has no <meta name="description">')
const drops = [
  /[ \t]*<!--\s*INTEGRATOR[\s\S]*?-->[ \t]*\n?/gi,
  /[ \t]*<link\b[^>]*\brel\s*=\s*"(?:shortcut icon|icon|apple-touch-icon|manifest|canonical)"[^>]*>[ \t]*\n?/gi,
  /[ \t]*<meta\b[^>]*\b(?:property|name)\s*=\s*"(?:og:[^"]*|twitter:[^"]*)"[^>]*>[ \t]*\n?/gi,
  /[ \t]*<script\b[^>]*type\s*=\s*"application\/ld\+json"[^>]*>[\s\S]*?<\/script>[ \t]*\n?/gi,
  /[ \t]*<!--home:head-->[\s\S]*?<!--\/home:head-->[ \t]*\n?/g,
]
for (const re of drops) head = head.replace(re, '')
const film = fs.readFileSync(path.join(REPO, 'src/film-shell/head.html'), 'utf8')
const take = (re) => [...film.matchAll(re)].map((m) => m[0])
const fromFilm = [
  ...take(/<link\b[^>]*\brel\s*=\s*"(?:icon|apple-touch-icon|manifest)"[^>]*>/gi),
  ...take(/<meta\b[^>]*\bproperty\s*=\s*"og:(?:site_name|locale|image[^"]*)"[^>]*>/gi),
  ...take(/<meta\b[^>]*\bname\s*=\s*"twitter:(?:card|image[^"]*)"[^>]*>/gi),
]
if (!fromFilm.some((t) => /og:image"/.test(t))) problems.push('src/film-shell/head.html names no og:image (the share picture of the home)')
const ld = take(/<script\b[^>]*type\s*=\s*"application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi)
const attr = (s) => String(s).replace(/&(?!(?:[a-z]+|#\d+);)/gi, '&amp;').replace(/"/g, '&quot;')
const block = [
  '<!--home:head-->',
  `<link rel="canonical" href="${ORIGIN}/">`,
  ...fromFilm.filter((t) => /rel\s*=\s*"(?:icon|apple-touch-icon|manifest)"/i.test(t)),
  '<meta property="og:type" content="website">',
  ...fromFilm.filter((t) => /og:(?:site_name|locale)/.test(t)),
  `<meta property="og:url" content="${ORIGIN}/">`,
  `<meta property="og:title" content="${attr(title)}">`,
  `<meta property="og:description" content="${attr(desc || '')}">`,
  ...fromFilm.filter((t) => /og:image/.test(t)),
  ...fromFilm.filter((t) => /twitter:card/.test(t)),
  `<meta name="twitter:title" content="${attr(title)}">`,
  `<meta name="twitter:description" content="${attr(desc || '')}">`,
  ...fromFilm.filter((t) => /twitter:image/.test(t)),
  ...ld,
  '<!--/home:head-->',
].join('\n')
const anchor = /<meta\b[^>]*\bname\s*=\s*"description"[^>]*>\n?/i.exec(head) || /<title\b[^>]*>[\s\S]*?<\/title>\n?/i.exec(head)
head = head.slice(0, anchor.index + anchor[0].length) + (anchor[0].endsWith('\n') ? '' : '\n') + block + '\n' + head.slice(anchor.index + anchor[0].length)
report.push(`head: title "${title}"; description "${desc}"; canonical ${ORIGIN}/; icons, share picture and JSON-LD from src/film-shell/head.html (${fromFilm.length + ld.length} tags)`)

// ------------------------------------------------------------------------------------------------ the result
const out = head + body
if (/<video\b/i.test(out)) problems.push('the page has a <video>')
const local = /\/Users\/|file:\/\/|localhost|127\.0\.0\.1|cgs-redesign|\bpicker\//.exec(out)
if (local) problems.push(`the page names a local path or host: …${out.slice(Math.max(0, local.index - 40), local.index + 40)}…`)
if (/(^|[^\w./-])media\//.test(out.replace(/<!--[\s\S]*?-->/g, ''))) report.push('note: "media/" still appears in the page outside the rewritten URLs (check it is text, not a path)')
if (problems.length) { for (const p of problems) console.error('  FAIL ' + p); die(`${problems.length} problem(s): nothing written`) }

const sha = (b) => crypto.createHash('sha1').update(b).digest('hex').slice(0, 10)
const before = fs.existsSync(PAGE_OUT) ? fs.readFileSync(PAGE_OUT, 'utf8') : null
const copies = []
for (const f of [...mediaFiles].sort()) {
  const a = path.join(MEDIA_IN, f), b = path.join(MEDIA_OUT, f)
  const buf = fs.readFileSync(a)
  const was = fs.existsSync(b) ? fs.readFileSync(b) : null
  copies.push([f, buf, was == null ? 'new' : sha(was) === sha(buf) ? 'same' : 'changed'])
}
const stale = walk(MEDIA_OUT).map((f) => rel(MEDIA_OUT, f)).filter((f) => !mediaFiles.has(f))
if (!DRY) {
  fs.mkdirSync(path.dirname(PAGE_OUT), { recursive: true })
  fs.writeFileSync(PAGE_OUT, out)
  for (const [f, buf, st] of copies) if (st !== 'same') { fs.mkdirSync(path.dirname(path.join(MEDIA_OUT, f)), { recursive: true }); fs.writeFileSync(path.join(MEDIA_OUT, f), buf) }
}
for (const r of report) console.log('  ' + r)
console.log(`  ${DRY ? 'would write' : 'wrote'} src/home/index.html: ${(out.length / 1024).toFixed(0)} KB (${before == null ? 'new' : before === out ? 'unchanged' : 'changed'}), from ${PAGE_IN}`)
for (const [f, buf, st] of copies) console.log(`  ${DRY ? 'would copy' : st === 'same' ? 'kept' : 'copied'} public/home/${f} (${(buf.length / 1024).toFixed(0)} KB, ${st})`)
if (stale.length) console.log(`  public/home/ also has ${stale.length} file(s) the new media/ does not (not deleted): ${stale.join(', ')}`)
console.log(`home-sync: ${DRY ? 'dry run, nothing written' : 'done'}. Next: npx vite build && node scripts/stubs.mjs && node scripts/film-check.mjs`)
