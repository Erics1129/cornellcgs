# The old site at /old/

## What it is

Until December 2026 the home page of cornellcgs.org was "the film": a scroll-driven film with a loading screen, a menu and
seven pages (About, Our Work, Our team, Mini games, Events, Join, Privacy and Terms). The new home page (`src/home/`)
replaced it at `/`. The old site is kept whole and still works at **https://cornellcgs.org/old/** so it can keep being
developed. It is hidden from search engines: every `/old/` page says `noindex`, names its own address as canonical,
and is left out of `sitemap.xml`.

| Address | What it shows |
| --- | --- |
| `/old/` | the film from the top (loading screen, then the film), the old home |
| `/old/about/`, `/old/whoWeAre/` | About |
| `/old/world/` | About, at its "world" part |
| `/old/work/`, `/old/whatWeDo/` | Our Work |
| `/old/mlProcess/` | Our Work, at the machine learning process |
| `/old/team/`, `/old/ourTeam/` | Our team |
| `/old/advisors/` | Our team, at the advisors |
| `/old/join/` | Join |
| `/old/contact/` | Join, at the contact inboxes |
| `/old/events/` | Events |
| `/old/games/` | Mini games (the film's page about them) |
| `/old/privacy/`, `/old/terms/` | Privacy, Terms |
| `/old/film/<scene>/` | the film, opened at one of its scenes (the film writes these addresses as it plays) |

Inside `/old/`, every link, the menu, the logo, "home", back and forward stay under `/old/`. Links to the mini games go
to the real `/minigames/...` pages, which are shared with the new site. Old `/old/#p/<page>` links forward to the
page, as they did on the old home.

The same film also still serves the root info pages (`/about/`, `/join/`, `/ourTeam/` and the rest) until new pages
replace them. There, "home" loads the new home page instead.

## Which folders hold it

Nothing is copied for `/old/`: the old site and the root info pages share these files.

- `public/film/`: the whole film site (code, scenes, films, pictures, three.js in `vendor/`), served at `/film/`. It is
  a copy of the redesign's `picker/` tree made by `scripts/film-sync.mjs`. Do not edit it by hand unless you also
  record the edit in `src/film-shell/sync.json` (see "handEdits" below).
- `src/film-shell/`: the page's parts from the same sync (the head, the inline loading screen, every word of the site
  as plain HTML, per-route titles in `meta.json`, the scene list, `sync.json`).
- `index.html` and `scripts/vite-film-shell.mjs`: build the film page from those parts.
- `src/film-site.ts`: starts the film (from `src/main.tsx`). It knows the old site by `window.__cgsBase = "/old/"`.
- `public/old/router.js`: the old site's router. It wraps the film's own router (`/film/site/router.js`) so that every
  address the film reads or writes is under `/old/`.
- `scripts/stubs.mjs`: writes one real page per address, after the build, under `/old/` too.

## How /old/ is produced

1. `npx vite build` makes the film page. `scripts/vite-home.mjs` then moves it to `dist/film-shell.html`, because
   `dist/index.html` is the new home.
2. `node scripts/stubs.mjs` writes every film address from `dist/film-shell.html`, first at the root, then again under
   `dist/old/`. It writes `dist/old/index.html` (route `/`, the film), each info address, and each `/old/film/<scene>/`.
   Each `/old/` page gets:
   - `window.__cgsBase="/old/"` and its route;
   - `<meta name="robots" content="noindex">` and a canonical of its own address;
   - one import map entry that sends `/film/site/router.js` to `/old/router.js`.
3. At the end, `scripts/film-bust.mjs` adds the build's version (`?v=...`) to every film module. It keeps a page's own
   import map entry, so the old router stays in place.

The film's router already supports a base path. `public/old/router.js` only passes it the base, so the film's code in
`public/film/` is the same for `/` and for `/old/`. While the old site runs, `src/film-site.ts` keeps its canonical
and `og:url` on its own `/old/` address, because the film rewrites them from `meta.json` as it moves.

## How to run it locally

```
npm install
npx vite build && node scripts/stubs.mjs
node scripts/pages-serve.mjs          # serves dist/ the way GitHub Pages does, at http://127.0.0.1:5191/
```

Then open http://127.0.0.1:5191/old/. (`npm run dev` serves the new home at `/` and the film at the root info
addresses, but not `/old/`.) The build needs `.env.local`; ask the owner for it, and never commit it.

Checks before any deploy:

```
node scripts/film-check.mjs           # files, pages, sizes, git; includes the /old/ pages
node scripts/film-smoke.mjs           # opens the pages in a browser; walks the old menu from /old/
```

## The sync from the picker, and the warning about Mike

The film is made in the redesign's `picker/` folder, not in this repo. `node scripts/film-sync.mjs --from <picker
folder>` copies it into `public/film/` and `src/film-shell/` and records every file with its size and hash in
`src/film-shell/sync.json`. `film-check` fails if `public/film/` differs from that record.

`sync.json` has a **`handEdits`** entry. The member **Mike** was added after Daniel directly in this repo, in
`public/film/kit/names.js`, `public/film/site/words.html`, `public/film/site/meta.json` and in `src/film-shell/`, and
`sync.json` was updated to match. The picker does not have Mike yet. **The next film-sync will remove him again unless
he is added in the picker first.** Mike is not on the film's own team page (`protos/pg-team/content.js`): that page lays
out exactly nine fish (`school.js`: `SLOTS`, `LOOSE`, `OPEN`), and a tenth member makes it throw. He can join it once the
page has a tenth place.

## What must not be removed from gh-pages

Deploys only add files, and the published site is close to GitHub Pages' 1 GB limit, so someone may prune old files
from the `gh-pages` branch. When pruning, keep:

- `film/**`, all of it, including `film/vendor/`, `film/films/`, `film/site/` and `film/protos/`. Both `/old/` and the
  root info pages load from it. Old copies of these files are overwritten in place (same names), not left behind.
- `old/**`: the `/old/` pages and `old/router.js`.
- The `assets/main-*.js` that the current `index.html`, `film-shell.html` and the film pages name (open one and look
  for `assets/main-`), and every `assets/*` file the current pages load.
- `film-shell.html`, `game-shell.html`, `index.html`, `404.html`, `robots.txt`, `sitemap.xml`, `CNAME`, `.nojekyll`
  and every page folder (`about/`, `join/`, `ourTeam/`, `minigames/` ...).

What can go: hashed files under `assets/` that no current page names (bundles of earlier builds).
