// The old site's router (docs/OLD-SITE.md). Every page under /old/ has an import map entry that sends the film's
// router (/film/site/router.js) here; this module loads the real one and makes every router it creates live under
// the page's base (window.__cgsBase, '/old/'), so each address the film reads or writes stays under /old/.
// The real router is asked for with the build's version (window.__filmV, scripts/film-bust.mjs): that address is not
// the import map's key, so it is the film's own module, the same one the page preloads.
const v = typeof window !== 'undefined' && window.__filmV ? '?v=' + window.__filmV : '?base'
const R = await import('/film/site/router.js' + v)
const BASE = (typeof window !== 'undefined' && window.__cgsBase) || '/'

export const FIRST_SLOT = R.FIRST_SLOT
export const LIVE_ORIGIN = R.LIVE_ORIGIN
export const PAGES = R.PAGES
export const SECTIONS = R.SECTIONS
export const parse = R.parse
export function createRouter(options = {}) {
  return R.createRouter({ ...options, base: options.base && options.base !== '/' ? options.base : BASE })
}
