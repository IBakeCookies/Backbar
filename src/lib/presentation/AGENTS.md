# Presentation layer — rules

UI only (this directory and `src/routes`). **Never** imports `#lib/data/*`.
When persisted entity types exist, they come from `#lib/business/type` — the
one place; never re-export an entity type from a model as a convenience. Read
with the root [AGENTS.md](../../../AGENTS.md).

All styling rules live in [STYLE.md](style/STYLE.md): tokens-only classes, the
`dark:` ban, the three colour roles, the two hover families, backdrop-blur,
sonner's registry deviations, the Tailwind scanner gotchas, the adding-a-theme
checklist. **Read it before touching markup, classes, or anything under
`style/`.**

## R2 — Routes and components hold no logic

Direction is cheap to enforce and placement is not: a route importing business
code is legal, so logic drifts into `+page.svelte`, out of any unit test's reach.

The commonest form of that drift is an error rather than a judgement call: an
`await` or a `.then()` inside a `$effect` in a `.svelte` file under
`src/routes/**` or `presentation/**` fails `no-restricted-syntax`, because a
file that sequences reads and holds their results is orchestrating. Read in a
store and take the value. What the selector cannot see is a synchronous pile —
a page of `$derived` chains computing policy is still legal and still wrong.

Reads end at a store: `presentation-not-to-business-model` in
`.dependency-cruiser.cjs` is an **error** when a route or component
value-imports `#lib/business/model/*` (stores, state, `utils`, and
`import type` are fine). `.server.ts` and `+server.ts` are the composition root
and may import a model; so may specs and `.stories.svelte`, which build their
own fixtures.

A `+page.svelte` may contain: markup, local UI-only state (a draft's values,
open/closed toggles, view preferences), formatters, and thin `$derived` aliases
of a store. Anything else goes in a module:

| Kind of code                     | Where it goes                                        |
| -------------------------------- | ---------------------------------------------------- |
| Pure domain logic                | `business/model/*.ts`                                |
| General-purpose pure helpers     | `business/utils/*.ts` (value-importable by routes)   |
| Reactive state + persistence     | `business/store/*.svelte.ts`                         |
| Labels, thresholds, colors, i18n | `presentation/utils/*.ts`, `presentation/component/` |
| Drafts and the saves they pick   | `presentation/utils/*.svelte.ts`                     |

Rule of thumb: if you cannot test it at **any** level in R6's table, it is in
the wrong file.

## Components

- Components take snippets/props from the layout; they do not reach into stores
  themselves. `nav.svelte` takes its right-side controls as an `actions`
  snippet, which the `(app)` layout fills with the theme and bar backup menus.
- **A component takes `class` and merges it with `cn`** — `class?: string` on
  its `Props`, `class: className` last in the destructure, and `cn` wrapping the
  root's own literal on the one element that owns the box. No `...restProps`,
  no `ref`, no `data-slot`: that is the vendored `ui/` shape, not ours. **The
  prop overrides because `cn` is extended, not bare** — `utils/index.ts`
  registers this repo's `--spacing-*`, `--text-*`, `--shadow-*` and
  `--container-*` names with `twMerge`, which otherwise lets `px-box-lg`
  survive a caller's `px-4`.
- **Every internal link goes through `localizeHref`**, and every comparison
  against the current path through `deLocalizeUrl` — on `/de/*` an unprefixed
  href drops the visitor back to English ([docs/deployment.md](../../../docs/deployment.md)).
- **An inline editor focuses with `{@attach (node) => node.focus()}`, never
  `autofocus`.** The attribute is inert on any node inserted after load.
- **A `DropdownMenu.Item` never contains a focusable child, and an input inside
  menu content stops the keys it needs.** The menu's Tab handler moves focus
  past the whole menu, so a nested `<button>` is unreachable — a row of two
  actions is two sibling items in a `DropdownMenu.Group`. The content's keydown
  handler claims arrows/Home/End and every character for typeahead regardless
  of target, so an `<input>` in a menu `stopPropagation()`s the keys it owns —
  never Escape, whose listener sits on `document`.
- **A combobox inside a dialog `stopPropagation()`s the Escape that closes its
  own list**, and only in the list-open branch: bits-ui's escape layer listens
  on `document`, so an unstopped Escape closes the whole dialog.
- **A seeded editor copies its seed at mount**, so every re-opening must be a
  fresh mount (`{#key}` on the draft, or an `{#if}` inside a keyed `{#each}`),
  never a re-seed of a live one.
- **A double-click's second click does nothing, app-wide** (`double-click.ts`,
  on the root layout). A control pressed in quick succession takes `data-repeats`.
- **Every form control carries an `id` or a `name`**; `$props.id()` wherever
  the component can mount twice (STYLE.md).
- Storybook stories live **beside their component** (`*.stories.svelte`), one
  file per component or primitive group — see
  [docs/testing.md](../../../docs/testing.md) for what runs them and the a11y
  gate.

## Settled decisions — do not re-litigate

- **Search on `/cocktails` replaces the lists with every cocktail whose name
  matches, fewest missing first** (`searchCocktails`). The filters narrow the
  results, never the distance they reach. Pinned by `cocktail-list.e2e.ts`,
  "search › finds a cocktail far from your shelf", and
  `cocktail-filter.e2e.ts`, "search › under a filter still finds a cocktail far
  from your shelf".
- **The last list holds every cocktail 4+ away, fewest missing first**, so a
  filter reaches every one. Pinned by `cocktail-list.test.ts`, "lists the last
  bucket fewest missing first".
- **A dislike never hides a cocktail**: it is badged, keeps its place, and is
  counted everywhere but Buy next's rank. Pinned by `disliked-cocktail.e2e.ts`,
  "on /cocktails › lists a cocktail you dislike in its place in Ready now".
- **`suggestion-picker.svelte` is buttons under an input, not an ARIA
  combobox**, which would promise arrow keys the design lacks; Enter adds the
  first. `/cocktails`' offers every ingredient, kinds included, so "Without
  Spirits" can be asked. Strength is one radio choice, not checkboxes.
- **The `/cocktails` filter stays in its route, New and Edit's draft in
  `own-cocktail-form.svelte`.** A store for either adds more surface than it
  removes: in `business/store` the `replaceState` + `goto` stay in the route
  (R5); in `presentation/utils` it reaches `cocktail-address.ts` only through
  `ShelfStore` (`presentation-not-to-business-model`). The draft's checks
  already live in `isOwnCocktailRecord`.
- **Every `CocktailCard` shows the same on every page**, from
  `summarizeCocktail`; each route wires it, as a wrapper would read the store.
  Not made in a while is five links at most at any width; on a phone, On my
  shelf starts folded each visit. Pinned by `cocktail-card.e2e.ts`, `home.e2e.ts`
  "On my shelf on a phone", `made-it-log.e2e.ts` "lists five at most".
- **A shared bar's link keeps its bottles in the hash, which no server sees**
  (`#shelf=…`, the user); both Vercel scripts' `beforeSend` drop it. Pinned by
  `shared-bar.e2e.ts` "copies a link to your bar" and `url.test.ts`.
