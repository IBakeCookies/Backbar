# Backlog

Open work only. Delete an item in the change that finishes it; when the app is
done this file is close to empty. Items carry the decisions settled in grilling
until `/plan` turns them into failing tests.

## Release 1: shelf and matching

- Import, from Bar Assistant data (github.com/bar-assistant/data, MIT), pinned
  to one upstream version, into one normalised JSON file:
  - Keep ingredient ids, `_parent_id`, strength, `optional`, `substitutes`,
    `is_specified`, tags, glass, method, `abv`.
  - Drop upstream's `category`; it disagrees with `_parent_id`.
  - Amounts in oz go to ml at 30 ml per oz. Every other upstream unit stays
    as written: dash, barspoon, top-up, drops, leaves, slice and about 40
    more. Spellings of one unit are merged: singular and plural ("1 drop",
    not "1 drops"), `tsp` → teaspoon, `topup`/`top` → top-up. Unit names
    are translated like the other names.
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
    A ticked Tequila does not fill a Tequila Blanco line. Decided 2026-12-02
    on Fable's advice: the reverse would let Bitters fill Peychaud's and Amaro
    fill Fernet. Instead, the shelf steers you to tick the exact bottle (see
    the `/shelf` list below).
  - Recipe-level `substitutes` count, and `is_specified: true` keeps a line
    exact, with no variants. Upstream sets it on 1 of 3,120 lines.
  - Interchangeable groups:
    - `cointreau` / `triple-sec` / `dry-curacao` / `orange-curacao` (holds
      only because of the `blue-curacao` → `liqueurs` override)
    - `champagne` / `prosecco` / `sparkling-wine`
    - `tequila-blanco` / `tequila-reposado`, without `tequila`
    - `lillet-blanc` / `cocchi-aperitivo-americano`
    - `brown-rum` / `dark-rum`
    - Through the chain, a parent in a group makes every one of its children a
      mate. Add a parent only when all its children belong (with `tequila`,
      añejo would join).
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
- Data for the `/shelf` list, which is one grouped list where a tick means
  you own it:
  - A node is a heading only when ticking it could fill no recipe line.
    Every other node can be ticked.
  - Each row carries how many recipe lines name exactly it, and a family's
    rows sort by that count (Tequila Blanco 47, Tequila Reposado 19,
    Tequila 1).
- German names for ingredients, tags, glasses, methods and units, translated
  once by the agent and committed. A missing one falls back to English.
  Instructions and descriptions stay English.
- Name search over all cocktails: each typed word matches anywhere in the
  name, ignoring case, accents and apostrophes; results sort by name.
- Ingredient filter ("With") on `/cocktails`: narrows every bucket and the
  search to cocktails that use all the chosen ingredients, without touching
  the shelf. A chosen ingredient also matches its variants (Gin catches Old
  Tom Gin). Filters use the same overridden tree as matching, so Vodka does
  not catch Vodka Citron.
- "Without" ingredient filter beside it: drops cocktails that use any chosen
  ingredient or one of its variants.
- Strength filter (non-alcoholic / weak / medium / strong) from upstream
  `abv`: non-alcoholic ≤ 0.5 %, weak ≤ 13 %, medium ≤ 20 %, strong above.
  One definition with the Release 3 bands, whose "low" is non-alcoholic plus
  weak. A cocktail with no `abv` matches no strength. Upstream ABV bugs
  (Benton's Old Fashioned 0.34 %) are left as upstream has them.
- Cocktail page data: the recipe, the photo with its credit, and which
  substitute was used.

## Release 2

- Taste filter on `/cocktails`, next to the ingredient filter. Upstream cocktail
  `tags` are too inconsistent for it (Daiquiri carries no taste tag), so a
  cocktail's taste is derived from its ingredients' `taste_descriptors`
  (lime juice: sour; simple syrup: sweet; Campari: bitter), and sweetness can
  also use `sugar_g_per_ml` (really g/L). Upstream `acidity` was empty in
  every sample. The import keeps both fields. Before `/plan`: check how
  complete they are across the whole data set, and settle the derivation rule
  (for example a volume share of ingredients carrying the descriptor).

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

- Like and dislike, as buttons on the cocktail page. Disliked cocktails drop
  out of the results and the ranking.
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
