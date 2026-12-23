# Data layer — rules

Owns storage primitives (`storage/`) and repositories with `$`-prefixed controllers
(`repository/`). Today that is the cookie backend (`storage/cookie.ts`) with the appearance
cookies (`repository/appearance-repository.ts`), and the IndexedDB connection
(`storage/indexed-db.ts`) with one repository per store (`repository/shelf-`, `rating-`, `own-cocktail-`,
`note-`, `party-`, `made-`, `running-low-` and `exported-bar-repository.ts`, the last export) and the import that
replaces the first seven and records them as that export, in one transaction (`repository/bar-repository.ts`).
It also owns the catalogue: the import from Bar Assistant behind `npm run data:update` (a weekly
PR: `.github/workflows/data-update.yml`), the files it commits (`catalogue/`, with upstream's
`LICENSE`), the read the browser loads them by (`repository/catalogue-repository.ts`), its types
(`type/`) and general helpers (`utils/`). Read with the root [AGENTS.md](../../../AGENTS.md).

## R1 — this layer never imports upward

Not from `business`, not from `presentation`. Model defaults a migration or a
read needs are **passed in as parameters**. Framework objects come in as
structural types — `CookieSource` is anything with `get(name)`, which
SvelteKit's `event.cookies` and the browser's `documentCookies()` both satisfy —
so the layer never depends on SvelteKit.

## Naming — `$` + a verb

Enforced by eslint on `repository/**`: an exported repository function is `$`
plus one of `create`, `read`, `update`, `delete`, `export`, `import`,
`restore`. An upsert is `$updateX` and its doc comment says so.

Inside `.svelte`/`.svelte.ts` the `$` prefix is reserved for runes, so import
the repository as a namespace:
`import * as appearanceRepository from '#lib/data/repository/appearance-repository.ts'`.

## R4 — Model inputs are persisted data, not preferences

Anything a calculation reads is persisted through a repository here, in
storage that survives a reload.

- **IndexedDB** (via a repository over `storage/indexed-db.ts`): everything a
  calculation reads — the `shelf`, `rating`, `own-cocktail`, `note`, `party`, `made`, `running-low` and `exported-bar` stores.
- **Cookies** (via `repository/appearance-repository.ts`): only what SSR must
  know before hydration — `hooks.server.ts` stamps the theme and scenery
  classes so the first paint is already correct. Nothing else.
- **localStorage**: only values whose loss costs at most a gesture (a view
  preference).
- **sessionStorage**: only what must survive exactly one reload.

### Validate on read, in the business layer that owns the shape

Persisted values are user-reachable — hand-edited, or written by a build since
deployed over. The data layer **parses** (the seed cookie accepts strict digits
only; `Number('')` is 0); it does not know what a valid value means. The
business layer that owns the shape validates every read:
`resolveThemeName` (`business/model/theme.ts`) turns a stored theme that a
deploy has since deleted into `undefined`, so it never resolves to no CSS;
`resolveShelf` (`business/model/shelf.ts`) keeps only the ids the catalogue
still has, for the shelf and its running-low marks.

**Add a validator with each new persisted shape** and route every read through
it — a typed return describes a well-formed record, never guarantees one.

### No store talks to a storage API directly

Not IndexedDB, not `document.cookie`, not `localStorage`, not anything that
comes later. Key names, cookie attributes and schema live in exactly one
data-layer module, or they would be spelled at every call site; a cookie is
also read on the server and written in the browser. The cookie write attributes (`path`, one-year `max-age`,
`SameSite=Lax`) live once in `storage/cookie.ts`, for both the browser write
and SvelteKit's `cookies.set`.

## Changing the IndexedDB schema

1. Bump `DATABASE_VERSION` in `storage/indexed-db.ts`.
2. Add the store inside `onupgradeneeded`, guarded by
   `if (!database.objectStoreNames.contains(...))` — upgrades are additive and
   idempotent, never destructive.
3. A tab still on the old build reloads into the new one (`openNewerDatabase` in
   `storage/indexed-db.ts`), its saves first (`$readIsReloadDue`): they must stay valid in the new schema.

## Settled decisions — do not re-litigate

### The catalogue is upstream at one commit plus our additions, merged on read

`npm run data:update` writes `catalogue/catalogue.json` from Bar Assistant with `catalogue/override.json`'s
parents and strengths, so matching and the filters read one `parentId` per ingredient; `utils/abv.ts` reckons
the `abv` of a drink with a corrected bottle again, as upstream does. Only oz converts (30 ml); every other
unit keeps upstream's word, spellings merged. A cocktail with an earlier one's name and lines is dropped.
Photos stay upstream at that commit (a build has none unless asked: `docs/deployment.md`). `$readCatalogue`
appends `addition.json` (our drinks, `photo: null`) and reads a word that is no unit as ours (`unit-rename.json`:
"strong" is a shot), not the import, which pulls upstream's latest; an id clash fails `catalogue-repository.test.ts`.
Own cocktails live in IndexedDB, not a server file (Vercel has no writable disk); `ShelfStore` joins them via `resolveOwnCocktails`, ids random.

### Each persisted shape keeps its own repository

Merging `shelf-`, `rating-`, `own-cocktail-`, `note-`, `party-`, `made-`, `running-low-` and `exported-bar-repository.ts`
into `bar-repository.ts` does not pay: the twenty-five `$` functions stay twenty-five, only
`storage/indexed-db.ts`'s `put*` helpers go private, and seven repository tests move.
