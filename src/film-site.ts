// Start the film site on cornellcgs.org (SITE.md, "The real repo"). The film site is the tree in public/film/,
// copied from the redesign's picker/ by scripts/film-sync.mjs: plain ES modules, so it is imported at run time and
// never bundled. The page already carries what it needs before this runs (index.html, scripts/vite-film-shell.mjs):
// <meta name="cgs-host" content="live"> (site/host.js: mode 'live', router 'path'), the import map (three ->
// /film/vendor/), the inline loader, every word of the site, and modulepreload links for the first screen.
import { film as FILM_PAGES } from './film-routes.json'

/** What the film site is told before its first module runs (window.__cgsFilm). */
export type FilmStart = {
  mode: 'live'
  router: 'path'
  /** the film site's route: '/', '/film/poker', '/team', '/join', '/work', '/games', '/about', '/events', '/privacy', '/terms' */
  route: string
  /** the part of that page an old address was about ('contact' for /contact/), else null */
  section: string | null
  /** the address as it was opened */
  from: string
  /** where the tree is served */
  root: string
}

const ROOT = '/film/'
// every module of the film is asked for with the build's version (scripts/film-bust.mjs writes window.__filmV and an
// import map entry per module), so a new deploy is never mixed with files a cache still holds
const FILM_V = (globalThis as { __filmV?: string }).__filmV
const ENTRY = ROOT + 'site/main.js' + (FILM_V ? '?v=' + FILM_V : '')

/** The film site's route for an address: '/ourTeam/' -> '/team', '/contact/' -> '/join' (section 'contact'). */
export function filmRoute(pathname: string): { route: string; section: string | null } {
  const p = pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/'
  if (p === '/' || p === '/index.html') return { route: '/', section: null }
  const scene = p.match(/^\/film\/([a-z0-9-]{1,40})$/)
  if (scene) return { route: '/film/' + scene[1], section: null }
  const page = FILM_PAGES.find((x) => '/' + x.path === p)
  if (page) return { route: page.route, section: page.section ?? null }
  return { route: p, section: null }
}

/**
 * Run a module of public/film/ as site.html does, with a <script type="module"> (it is the same module the
 * modulepreload links fetched). Not import(): Vite would rewrite that address (dev adds ?import and refuses files
 * of public/), and the film's tree must stay its own module graph, never part of the bundle.
 */
function runModule(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.type = 'module'
    s.src = src
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('could not load ' + src))
    document.head.appendChild(s)
  })
}

/**
 * '/' is the home page (src/home/, scripts/vite-home.mjs), a page of its own: the film never plays it in place. Every
 * way the film goes home (the logo, the menu, a page's "back to start", a link in the words) ends in the router's
 * history.pushState('/'), which becomes a real page load here; a plain click on a link to '/' is let through to the
 * browser before the film's own handlers take it (so the film does not start its way home first); and going back
 * onto an entry whose address is '/' loads the home too.
 */
function homeIsItsOwnPage(): void {
  const isHome = (u: URL) => u.origin === location.origin && (u.pathname === '/' || u.pathname === '/index.html')
  if (isHome(new URL(location.href))) return // this page is at '/' (an old cached copy): nothing to leave for
  const push = history.pushState.bind(history)
  history.pushState = (data: unknown, unused: string, url?: string | URL | null) => {
    if (url != null) {
      const u = new URL(String(url), location.href)
      if (isHome(u)) {
        location.assign(u.href)
        return
      }
    }
    push(data, unused, url)
  }
  addEventListener(
    'click',
    (ev) => {
      if (ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return
      const a = ev.target instanceof Element ? ev.target.closest('a[href]') : null
      if (!a || (a.getAttribute('target') || '_self') !== '_self') return
      let u: URL
      try {
        u = new URL(a.getAttribute('href') || '', location.href)
      } catch {
        return
      }
      if (isHome(u)) ev.stopPropagation()
    },
    true,
  )
  addEventListener(
    'popstate',
    (ev) => {
      if (!isHome(new URL(location.href))) return
      ev.stopImmediatePropagation()
      location.reload()
    },
    true,
  )
}

export async function startFilmSite(): Promise<void> {
  // Links from the old deck (/#p/join) went to a page by hash: forward them to its address, as before.
  const legacy = location.hash.match(/^#p\/([a-z-]+)$/)
  const old = legacy && FILM_PAGES.find((x) => x.id === legacy[1])
  if (old) {
    location.replace('/' + old.path + '/')
    return
  }
  homeIsItsOwnPage()
  const w = window as unknown as { __cgsRoute?: string; __cgsFilm?: Readonly<FilmStart> }
  const at = filmRoute(location.pathname)
  w.__cgsFilm = Object.freeze({
    mode: 'live',
    router: 'path',
    route: w.__cgsRoute || at.route,
    section: at.section,
    from: location.pathname,
    root: ROOT,
  } satisfies FilmStart)
  try {
    // site/main.js starts the film (or the calm page) as soon as it runs, exactly as it does in site.html
    await runModule(ENTRY)
  } catch (e) {
    // It did not load (a page cached across a deploy, a very old browser): every word is on the page already.
    console.error('[cgs] the film site did not start', e)
    const html = document.documentElement
    html.classList.add('calm')
    html.classList.remove('boot')
  }
}
