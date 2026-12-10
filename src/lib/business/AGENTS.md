# Business layer — rules

Domain logic: pure models (`model/`), reactive stores (`store/`), stateless
helpers (`utils/`), entity types (`type/`), app-wide reactive state from the
environment (`state/`, none yet). Read with [AGENTS.md](../../../AGENTS.md).

The layer's **root** is the sixth category and the easy one to get wrong:
composed, stateless facades over the data layer — `appearance.ts`, which
resolves the appearance cookies into what a request renders as. Not a store: no
reactive state. Not `utils/`: `utils/` holds no state and no storage, which lets
a route value-import from it (see `presentation-not-to-business-model`) and
which nothing touching storage may claim.

## Models

`model/*.ts` are pure functions of their inputs: no storage, no runes, no
clock read inside. That is what lets a `*.test.ts` pin an identity or a bound,
and what lets the SSR path import a model without pulling in a store
(`hooks.server.ts` imports `model/theme.ts`). The one nondeterministic function
is `randomScenerySeed`, because minting is its whole point; keep any new
randomness or clock reads out of `model/` and pass them in.

## R1 — never imports `#lib/presentation/*`

### `src/lib/logger.ts` sits below all three layers

The only module that does — every layer and the hooks report diagnostics, so a
home inside any one layer would break the direction for the other two. It
imports nothing from the app (`logger-imports-nothing`, an error) and is the
only file allowed to touch `console`; `no-console` is an **error** everywhere
else, and off only in `logger.ts`, `scripts/` and `.claude/hooks/`. Call
`logError` / `logWarning` with a message, the caught error, and a `context` of
ids and counts — **never user content**, the payload a reporting service would
ship off-device. Plugging one in is one `setLogSink` call in
`hooks.client.ts`.

Logging is **not** a user-facing surface. A failure the user must see gets
one too, chosen by presentation; silent is only acceptable where the screen is
already visibly wrong, and silent still means logged.

### A store never imports presentation; it takes an injected thunk

A toast, copy, or a presentation-owned key is handed to the store as a
purpose-named function by the layout that builds it — one thunk per case, not a
`NotificationKind` union mirroring the message catalogue. Importing it is
doubly illegal (eslint and depcruise), and `svelte-sonner`'s `toast` is
module-scope state no store may hold. Injection also keeps the store testable
without module mocks — the same reason R5 exists.

## R5 — Business code does not import SvelteKit routing

Stores take what they need as arguments: a value the URL owns arrives as a
thunk from the layout, never through `$app/state`.

The **environment** is an argument too. `ThemeStore` takes both appearance
snapshots — the SSR payload (`data.appearance`) and `appearance.ts`'s
`readClientAppearance()`, both read by the root `+layout.svelte` — instead of
reading `document.cookie` behind a `browser` check. The layout is the module
that genuinely runs in both places; a store handed two snapshots reconciles
them by precedence alone, and its spec needs no module mock to do it.

`$app/env`'s `browser` is fine where a module really does run in both
places. **Never inside an `$effect`**: effects do not run during SSR, so a
`browser` guard in one is dead code.

## Stores

### Every store reaches a route through its `setXStore()`

`setXStore()` wraps `setContext`, `getXStore()` wraps `getContext`. Sole
exception: a `*.test-harness.svelte`, which constructs directly because the
store under test is the thing it hands back.

A bare `new XStore(...)` in a route is not a shortcut, it is the hole:
`setContext` **throws outside component initialisation**, which is what makes
"a store only ever exists inside a component tree" enforced instead of
conventional. Do not assume the runes catch it: a store touching only
`$state`/`$derived` constructs fine in a `+page.ts` `load()` — state created on
the server and shared across SSR requests. `state/*.svelte.ts` is the one
module-scope exception, only for values derived from the environment (the
clock), never user data.

### Context is the creation rule; what the constructor does picks the tree

**Every store loads at init**, in its constructor, so a caller holding one
never has to know it is inert. Three questions place the `setXStore()` call:

- **Does the constructor do I/O?** If not, lifetime is irrelevant: put the
  store at the route.
- **Do several routes read it?** Then it belongs at their lowest shared node,
  and its data comes from _that_ node's load. `ThemeStore` is the clean case:
  `+layout.server.ts` reads the cookies, the root layout hands them to the
  constructor, and no route ever passes the store anything.
- **Does it hold state its source does not own?** Then hoist it above the
  consumers and take each fresh slice through a named setter. Do **not** add an
  `init(data)` for the route to call on arrival: if it resets everything it is
  recreation with a precondition bolted on, and if it does not, the store and
  its source are two authorities over one value.

Do not reach for a lazy `load()` to save boot cost: an inert store whose
correctness depends on the caller remembering a second call is worse than the
read it saves. A store whose input keeps moving follows it through a thunk
rather than exposing a `reload(x)` the page must remember to call.

### Loaded-ness is a field, never emptiness

Every store that reads carries its own `isLoading`/`isLoaded`, because an empty
array is an answer and a read that has not returned is the absence of one.
Collapsing them is how a page tells a user with a full bar "nothing here" —
the failure STYLE.md's first-paint rule exists to prevent.

A class field that a `$derived` initializer reads must be declared with `!` and
assigned first in the constructor — the deriveds are lazy, but TypeScript
checks declaration order.

### A debounced write flushes in `onDestroy`, never in an `$effect` teardown

An effect's cleanup runs before _every_ re-run, not only on destroy: flushing
there fires on each keystroke and defeats the debounce, and cancelling there
drops the last edit when the user navigates away. The note box writes on every
input and needs none; the first debounced write builds this once, as a shared
module (§0), with the flush-when-hidden listener beside it.

## Settled decisions — do not re-litigate

### `ThemeStore` and `ShelfStore` live in the root layout, outside the `{#key}`

The root layout keys the app subtree on the locale so a language switch
re-resolves every message without a reload. A store created inside that
subtree would be recreated on every switch: the theme would reset to the
load-time cookie snapshot, and the shelf would re-read IndexedDB.

### A ticked parent never fills its variant, outside an interchangeable group

`model/matching.ts` lets a variant stand in for its parent, never the reverse:
ticking Bitters must not fill Peychaud's, nor Amaro fill Fernet (the user, on
Fable's advice). Its groups and makes are defined there once. A parent joins a
group only when each child may fill every mate, as the chain lets it (one way):
with `tequila` in, Añejo would fill Tequila Blanco; Demerara under Dark rum may.

### Search matches anywhere; strength is one definition

Each typed word matches anywhere in the folded name (the user, over word
starts); `getStrength` in `model/cocktail-filter.ts` also sets Release 3's bands.

### `ShelfStore` takes no storage adapter

`store/shelf-store.svelte.spec.ts` refuses reads and fails writes on the browser's own
IndexedDB, as the e2e helpers do, so an injected seam would have one adapter and no test need.

### A party's missing bottles are the plain union of its picks' `missing`

`findMissingBottles` in `model/party.ts` lists each recipe id a pick lacks, so
one purchase can fill two rows (Lemon and Lemon juice) and one Add clears both
(the user, with Fable). Rejected the fewest bottles to buy. Pinned by "one Add
clears every row the bottle fills" in `e2e/party-list.e2e.ts`.
