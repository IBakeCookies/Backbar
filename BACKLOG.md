# Backlog

Open work only. Delete an item in the change that finishes it; when the app is
done this file is close to empty. Items carry the decisions settled in grilling
until `/plan` turns them into failing tests.

## Release 1: shelf and matching

- Import repair: upstream writes `amount_max: 0` for "no range" on every line
  of 3 cocktails (`as-kingston-negroni`, `savoy-special-1`, `the-infante`), and
  the catalogue keeps it, so a line would read "30–0 ml". Map 0 to null.
- `data:update` flags `agave-syrup` (750 g/L under `simple-syrup` at 600) and
  `gardenia-mix` (400 under `batter` at 100) as sweeter variants. Decide
  whether either earns an override in `src/lib/data/catalogue/override.json`.
- `demerara-rum` (child of `dark-rum`) fills Brown rum lines through the
  `brown-rum` / `dark-rum` group, against the rule that a parent joins a group
  only when every child belongs. Decide: keep it, or drop `dark-rum`'s group.
- `/shelf` list order: within a family the parent row sorts among its
  children by line count (Tequila Blanco 47, Tequila Reposado 19, Tequila 1);
  `buildShelfTree` gives every node its count, the page flattens it.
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
  substitute was used. When reading the catalogue, a name without German
  falls back to English; offline, a glass icon replaces the photo.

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
