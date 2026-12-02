# Backlog

Open work only. Delete an item in the change that finishes it; when the app is
done this file is close to empty. Items carry the decisions settled in grilling
until `/plan` turns them into failing tests.

## Release 0

- Upgrade to SvelteKit 3. Checked 2026-12-01; sources are in the session
  transcript.
  - Run `npx sv migrate sveltekit-3`. It updates `package.json`, tsconfig
    (which must extend `$app/tsconfig` with `include`/`exclude`) and
    `$app/environment` → `$app/env`, and rewrites `$lib` → `#lib`
    (`package.json` `imports`, explicit extensions, `.storybook/` too). It
    leaves `@migration-task` comments.
  - Bump:
    - kit ^3.4.1, adapter-node ^6.0.6
    - svelte ^5.57.1, vite ^8.0.12
    - paraglide ≥2.29, which accepts the readonly `page.url`
    - Storybook 11 everywhere. 10.6 breaks on Kit 3; 11.0.0 is from
      2026-12-01. `addon-svelte-csf` 5.1.6 already allows 11.
  - Delete `svelte.config.js`: Kit 3 throws a build error when it exists.
    - svelte-check ≥4.6 reads the Vite config instead.
    - ESLint passes `svelteConfig` from `loadConfig` in
      `@sveltejs/load-config`.
    - Fix the docs that mention the file.
  - Hand fixes:
    - Hook types now come from `@sveltejs/kit/hooks`, and `RequestEvent` is
      readonly. Paraglide's handle becomes
      `resolve({ ...event, request }, …)`.
    - `handleError` now gets expected `error()`s too.
    - `goto` options were renamed (`replace`, `refreshAll`, `reset`).
    - `$app/paths` pathnames lose the leading `/`.
    - Cookies use `cookie` v2, and the default path is `/`.
    - `no-navigation-without-resolve` is turned on.
    - Storybook 11: `$app/stores` mock is gone, and
      `parameters.sveltekit_experimental` moves to `beforeEach`; its
      automigration handles that.
  - Done when every gate is green: check, lint, depcheck, the unit projects,
    Storybook, e2e, and `make test` / `make e2e` / the prod image.

## Release 1: shelf and matching

- Import, from Bar Assistant data (github.com/bar-assistant/data, MIT), pinned
  to one upstream version, into one normalised JSON file:
  - Keep ingredient ids, `_parent_id`, strength, `optional`, `substitutes`,
    `is_specified`, tags, glass, method, `abv`.
  - Drop upstream's `category`; it disagrees with `_parent_id`.
  - Amounts go to ml at 30 ml per oz. Dashes, barspoons and top-ups stay as
    they are.
  - Photos are linked from GitHub at the pinned version, not committed.
    Offline, a glass icon shows instead.
- `npm run data:update`. It:
  - pulls the latest upstream and reapplies the overrides;
  - reports new or removed ids and untranslated names;
  - warns when a variant under a parent that recipes name is at least
    100 g/L sweeter than that parent;
  - fails when an override names an id upstream no longer has.
- Hierarchy overrides: a committed map from child `_id` to new `_parent_id`,
  from Fable's review.
  - Sweet or flavoured:
    - `sloe-gin`, `apricot-brandy` and `coconut-rum` → `liqueurs`
    - `orgeat-syrup`, `cinnamon-syrup`, `vanilla-syrup`, `honey-syrup`,
      `citrus-basil-syrup`, `hot-honey-clove-syrup` and `spiced-brown-nectar`
      → `syrups`
    - `cocchi-aperitivo-americano` and `pedro-ximenez` → `fortified-wine`
    - `vanilla-vodka` and `vodka-citron` → `spirits`
    - `sage-infused-vodka`, `fig-infused-mezcal` and
      `bacon-fat-infused-bourbon` → `infusions`
    - `pineapple-rum` → `sugarcane-based-spirits`
  - Style: `tequila`, `fruit-brandy`, `grappa` and `pisco` → `spirits`
  - Judgement calls: `blue-curacao` → `liqueurs`; `fernet-branca` →
    `aperitif`
- Matching rules:
  - "Ready now" and "missing exactly 1–4" distinct ingredients; more than 4
    is hidden from the results.
  - Only `water` is assumed and never missing. Salt, sugar and crushed ice
    count like anything else; upstream has no plain ice. Optional lines never
    count.
  - A variant stands in for its parent, never the reverse and never a sibling.
  - Recipe-level `substitutes` count, and `is_specified` blocks variants.
  - Interchangeable groups:
    - `cointreau` / `triple-sec` / `dry-curacao`
    - `champagne` / `prosecco`
    - `lillet-blanc` / `cocchi-aperitivo-americano`
    - `brown-rum` / `dark-rum`
  - "Makes":
    - `lime` → `lime-juice`, `lemon` → `lemon-juice`, `orange` →
      `orange-juice`, `grapefruit` → `grapefruit-juice`
    - `sugar` → `simple-syrup`
    - `egg` → `egg-white`
  - Swaps chain. The shelf is expanded with makes, then parents, then group
    mates, repeated until nothing new is added.
  - One bottle may fill two lines.
  - Each match records what stood in for what ("X instead of Y",
    "from Lime").
- Shelf repository on IndexedDB: bring back Fallow's IndexedDB rule and
  `fake-indexeddb`.
- German names for ingredients, tags, glasses, methods and units, translated
  once by the agent and committed. A missing one falls back to English.
  Instructions and descriptions stay English.
- Name search over all cocktails.
- Cocktail page data: the recipe, the photo with its credit, and which
  substitute was used.

## Release 2

- Unlock ranking:
  - The score is how many cocktails one more ingredient makes ready,
    substitution included, so a variant may outrank its parent.
  - Ties go to how many it brings one step closer.
  - Disliked cocktails don't count.
  - Makes and groups produce ties, such as Lime and Lime juice; settle how
    they show in `/plan`.
- Similar cocktails: overlap share (Jaccard) of non-optional ingredients. Each
  ingredient counts as its family: the highest ancestor that some recipe
  names, or itself if there is none (Old Tom Gin → Gin, Cointreau → Orange
  Curaçao). Top 5, ties broken by name.

## Release 3

- Like and dislike. Disliked cocktails drop out of the results and the
  ranking.
- Stats:
  - availability (ready ÷ all)
  - shelf by top-level group
  - top 5 liked tags and top 5 disliked tags
  - preferred ABV: the average over liked cocktails, split low ≤13 %,
    medium ≤20 %, high >20 %
  - totals
- Bar export and import as a JSON file: port Fallow's
  `business/backup.ts` and `data/repository/backup-repository.ts`.

## Platform

- Credit the data source and keep its licence notice.
- UI for everything above, built with the design skill, not before.
- Prune the Fallow-only style tokens listed in `STYLE.md`.
- A weekly GitHub job that runs `data:update` and opens a PR, once the repo is
  on GitHub.
- Later: a public Vercel deploy. It is blocked on photos: Bar Assistant's carry
  credits but no licence. Find a licence-clear source or drop photos there.
