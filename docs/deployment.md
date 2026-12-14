# Rendering, locales, deployment

Settled decisions about how pages are served. Read with the root
[AGENTS.md](../AGENTS.md); do not re-litigate these.

## No page is prerendered

Every page goes through a root layout that personalises the response per
cookie — the theme class, the scenery seed and motion are stamped into the HTML
by `hooks.server.ts`, so the first paint is already right. A build-time render
would bake the defaults in, and hydration would repair them with exactly the
flash of the wrong theme that server stamping exists to avoid. The crawler
files are endpoints, not pages (below).

## `app.html`'s pre-paint script names no theme

A first visit with no `theme` cookie on a dark-preferring OS swaps the default
theme's classes for the dark default's before first paint. `hooks.server.ts`
fills the `%theme.default%` / `%theme.default-dark%` placeholders with JS array
literals from the catalogue in `business/model/theme.ts`, so a default-theme
change is a one-place edit. The script swaps only the classes it owns:
assigning `className` would wipe the server-stamped scenery-motion class.

## `/de/*` is a real URL, not a cookie state

The paraglide strategy is `['url', 'cookie', 'baseLocale']`; `en` stays
unprefixed. Consequences that are easy to get wrong:

- Every internal `href` goes through `localizeHref`, and every comparison
  against a pathname goes through `deLocalizeUrl`. A raw `===` on
  `page.url.pathname` is wrong on every prefixed locale.
- Switching language is a client-side `goto` (`switchLocale` in
  `presentation/utils/locale.svelte.ts`), and the root layout keys the app on
  the locale so every `m.*()` re-resolves without a reload. `ThemeStore` is
  created outside that `{#key}`, or a switch would reset it.
- Adding a locale is four edits and no new component: `messages/<locale>.json`
  (key-for-key with `en.json`), `locales` in `project.inlang/settings.json`,
  `LOCALE_LABEL` in `presentation/utils/locale.svelte.ts` and `OG_LOCALES` in
  `seo-head.svelte` — total records keyed by `Locale`, so both fail to compile
  until filled in. The language menu and the sitemap derive from `locales`.
- The strategy is declared **twice** — in `vite.config.ts` for
  build/dev/vitest, and in the `paraglide` npm script for `check`/`prepare`.
  paraglide 2.x has no config file for it, so this is a deliberate exception to
  R3; change one and you must change the other.
- `paths.relative: false` in `vite.config.ts`: with SvelteKit's page-relative
  default, `localizeHref('./')` resolves against the current URL and SSR emits
  an href with no `/de` prefix on the German page.

## Vercel serves the public site (`@sveltejs/adapter-vercel`), photo-free

Free Hobby plan, over a Docker host. Photo credits are not licences: a build
reads photos as null unless `WITH_PHOTOS` is set (dev server, e2e build), so no
Vercel setting ships them. Pinned in `catalogue-repository.test.ts` ("photos").
In their place each cocktail shows a drawing of its glass
(`business/model/glass-shape.ts`); a catalogue glass with no drawing fails
`glass-shape.test.ts`, so the weekly data pull request goes red until one is
drawn.

## `robots.txt` and `sitemap.xml` prerender only when `PUBLIC_SITE_URL` is set

Both emit absolute URLs (`getSiteOrigin`); an unconditional prerender bakes in
`http://sveltekit-prerender`. `PUBLIC_SITE_URL` is set on Vercel in Production
only, so a preview uses its own origin. The sitemap lists the static pages in
every locale, not `/cocktail/[id]` or `/ingredient/[id]`, whose content the
server never renders. Pinned by "a crawler › finds every app page in English
and German in the sitemap" (`search-listing.e2e.ts`).

## Web Analytics and Speed Insights load only on Vercel

Gated on `VERCEL` (`isVercel` in the root layout's load), never in dev; both
are enabled in the Vercel dashboard. An env var undeclared in `src/env.ts`
reads as `undefined`, silently.

## Docker is dev and tests only, and owns `node_modules`

- The dev and test services bind-mount the source but shadow `node_modules`
  with an anonymous volume, so the container's install (Alpine, musl) never
  mixes with a host one. After a `package.json` change, `make deps` rebuilds
  and renews it.
- The image runs as `node`, so files the dev server writes into the mount
  (`.svelte-kit`, `src/lib/paraglide`) stay owned by the host user.
- Browser tests run in `Dockerfile.e2e` (Playwright's Ubuntu image): its
  Chromium has no musl build. Its `PLAYWRIGHT_VERSION` must equal the
  installed `@playwright/test`, and the build fails when they drift.
- Every compose service sits behind a profile, so a bare `docker compose up`
  starts nothing by accident.

## An unknown `/cocktail/[id]` or `/ingredient/[id]` is not a 404

It says it is not found inside the app, with status 200 (the user). The
catalogue loads in the browser; a real 404 would need a server load that reads
all 1.6 MB of it. Pinned by "the page › a cocktail that is not in the
catalogue says so" (`cocktail-recipe.e2e.ts`) and "the page › an unknown
address says the ingredient is not found" (`ingredient-page.e2e.ts`).

## The installed app runs offline (`src/service-worker.ts`)

The worker precaches the build, `static/` and a shell of every page route in
each locale (`$app/manifest`'s `routes`, each param as `_`). Kit hydrates the
nodes the HTML names, so a route's own shell paints it with no re-route on
mount; it fits any address while no page renders its data on the server.
Pages are network-first, never cached per address (a copy keeps a stale
theme). One manifest endpoint starts at the page locale's Home, so the app
opens in the language it was installed in. Pinned by `offline-app.e2e.ts`.
