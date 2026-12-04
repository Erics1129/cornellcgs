// Vite plugin: the home page. https://cornellcgs.org/ is the page in src/home/index.html (one built file, brought in
// by scripts/home-sync.mjs), not the film: the film site still serves every other address (scripts/stubs.mjs writes
// its pages from the film page).
//
// Build: Vite makes the film page as dist/index.html (index.html + scripts/vite-film-shell.mjs, with the main entry
// assets/main-*.js); when the bundle is written this plugin moves it to dist/film-shell.html (the base stubs.mjs
// writes every film page from, as dist/game-shell.html is for the mini games) and writes the home as dist/index.html.
// Dev: / and /index.html answer the home; every other address is as before.
//
// What the build adds to src/home/index.html (buildHome):
//   - each /home/<file> it names carries ?v=<the first 10 hex of the file's sha1>, so a new picture is never hidden by a
//     cached old one and an unchanged one stays cached (the film's modules and stylesheets carry the build's version
//     the same way, scripts/film-bust.mjs);
//   - <meta name="cgs-build" content="/assets/main-*.js">: the build this page belongs to, the one line
//     fast-deploy.sh greps dist/index.html and the live / for to know the deploy is live;
//   - the old deck's addresses (/#p/join) forward to their pages (src/film-routes.json), as the film home did.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const MEDIA = /(^|[^\w./-])\/home\/([\w./-]+?\.(?:jpe?g|png|webp|avif|gif|svg|mp4|webm|json|woff2?))(?![\w./?-])/g

/** src/home/index.html made ready to serve. mainJs: 'assets/main-*.js' of the same build (omit in dev). */
export function buildHome(repo, { mainJs = null } = {}) {
  const src = path.join(repo, 'src/home/index.html')
  if (!fs.existsSync(src)) throw new Error('src/home/index.html is missing: run node scripts/home-sync.mjs <folder> first')
  let html = fs.readFileSync(src, 'utf8')
  const hashes = new Map()
  const missing = new Set()
  html = html.replace(MEDIA, (m, pre, f) => {
    const file = path.join(repo, 'public/home', f)
    if (!fs.existsSync(file)) { missing.add('/home/' + f); return m }
    if (!hashes.has(f)) hashes.set(f, crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 10))
    return `${pre}/home/${f}?v=${hashes.get(f)}`
  })
  if (missing.size) throw new Error(`src/home/index.html names file(s) public/home/ does not have: ${[...missing].join(', ')}`)
  const routes = JSON.parse(fs.readFileSync(path.join(repo, 'src/film-routes.json'), 'utf8'))
  const old = Object.fromEntries(routes.film.map((p) => [p.id, '/' + p.path + '/']))
  const forward = `<script>(function(){var m=/^#p\\/([a-z-]+)$/.exec(location.hash),t=${JSON.stringify(old)};if(m&&t[m[1]])location.replace(t[m[1]])})()</script>`
  const build = mainJs ? `<meta name="cgs-build" content="/${mainJs}">\n` : ''
  if (!html.includes('<!--/home:head-->')) throw new Error('src/home/index.html has no <!--home:head--> block: run node scripts/home-sync.mjs again')
  html = html.replace('<!--/home:head-->', () => `${build}${forward}\n<!--/home:head-->`)
  return html
}

export function homePage({ repo }) {
  let outDir = path.join(repo, 'dist')
  return {
    name: 'cgs-home',
    configResolved(config) { outDir = path.resolve(config.root, config.build.outDir) },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const p = String(req.url || '/').split(/[?#]/)[0]
        if (p !== '/' && p !== '/index.html') return next()
        try {
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(buildHome(repo))
        } catch (e) { next(e) }
      })
    },
    closeBundle() {
      const index = path.join(outDir, 'index.html')
      const shell = path.join(outDir, 'film-shell.html')
      if (!fs.existsSync(index)) return
      const built = fs.readFileSync(index, 'utf8')
      if (!built.includes('<!--film:body-->')) return // already the home (or not this build)
      fs.renameSync(index, shell)
      const mains = built.match(/assets\/main-[\w-]+\.js/g) || []
      if (new Set(mains).size !== 1) throw new Error(`the film page names assets/main-*.js ${mains.length} times (expected once)`)
      fs.writeFileSync(index, buildHome(repo, { mainJs: mains[0] }))
      console.log(`\x1b[36m[home] dist/index.html is the home page (src/home/); the film page is dist/film-shell.html\x1b[0m`)
    },
  }
}
