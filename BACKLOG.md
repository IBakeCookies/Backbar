# Backlog

Open work only. Delete an item in the change that finishes it; when the app is
done this file is close to empty. Items carry the decisions settled in grilling
until `/plan` turns them into failing tests.

## Release 0

- Upgrade to SvelteKit 3. If a tool does not support it, stay on 2 and keep
  this item. Checked 2026-12-01:
  - `@sveltejs/kit` 3.4.1 (3.0.0 shipped 2026-10-01) needs vite ^8.0.12,
    svelte ^5.57.1, TypeScript ^6, vite-plugin-svelte ^7 and Node >=22.17.
  - `@sveltejs/adapter-node` 6.0.6.
  - `@storybook/sveltekit` 10.6.10 sets no Kit peer. 11.0.0 needs Kit ^3 but
    is only a day old; prefer 10.6 if it works.
  - Still open: the breaking changes in the migration guide, and whether
    Paraglide 2 works with Kit 3 or 3.x is needed.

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
