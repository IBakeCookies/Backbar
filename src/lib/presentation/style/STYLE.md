# STYLE.md — styling rules for Backbar

Read this before touching markup, classes, or anything under
`src/lib/presentation/style/`. It is the styling half of
[AGENTS.md](../../../../AGENTS.md) §2 and binds the same way.

- Stylesheets live in `src/lib/presentation/style/`, never in `src/routes/`.
  `app.css` is the only entry (imported by the root layout); its import order
  is the cascade order and is load-bearing:

  | File            | Owns                                                       |
  | --------------- | ---------------------------------------------------------- |
  | `scenery/*.css` | one decorative layer per animated theme                    |
  | `tokens.css`    | `@custom-variant` + `@theme inline` — what utilities exist |
  | `base.css`      | `:root` defaults, `@layer base`, `.dark`                   |
  | `themes.css`    | one palette class per theme, overriding `base.css`         |

- **The theme system came from Fallow, and so did some of its tokens.** The
  palettes still declare Fallow-only colour families (`mind`, `body`, `flow`,
  `mixed`, `series`) and `tokens.css` still carries Fallow-only `@utility`
  composites (`order-badge`, `hatch`, `log-row`, `stat-line`, `figure`,
  `figure-cell`, `band-track`/`band-fill`). They are slated for pruning: do not
  build on them. When a feature needs a domain colour, add it under its own
  name; when the pruning lands, it removes them from every theme block, the
  `.dark` seed and `tokens.css` in one change — and from
  `theme.stories.svelte`, whose inset story renders a `log-row`.
- Semantic Tailwind tokens from `tokens.css` only — no raw palette classes
  (`text-zinc-400`) in components, including class strings built in `.ts`
  helpers.
- **Never `dark:` in a component.** It does match — `@custom-variant dark
(&:is(.dark *))` in `tokens.css`, and about half the catalogue stamps
  `.dark` — and that is the problem: a **binary** over dozens of distinct
  palettes bakes one hardcoded dark look across every dark theme and does
  nothing on the light ones. Any light/dark difference must come from a token
  the themes already swap. `-strong` is not "darker" — it means _more contrast
  against this theme's own background_: lighter on every dark theme, darker on
  every light one. Never use it as a fill under light-coloured content.
- **A state colour has three roles and three rungs; picking the wrong one is
  the usual contrast bug.** Bare (`bg-danger`, `border-danger`) is the fill.
  `-strong` (`text-danger-strong`) is text on a _tinted_ background — the
  `bg-danger-wash` + `text-danger-strong` + `border-danger-tint` recipe every
  callout uses, and the right choice for anything longer than a label. `-ink`
  (`text-danger-ink`) is text on the _solid_ fill, and exists only for short
  bold labels: chips, badges. `-strong` on a solid fill is the same hue twice
  and reads as mush. `-ink` is derived in `base.css` from the fill's own
  lightness, so a theme that overrides a fill silently changes its ink — after
  touching a fill, run `node scripts/ink-contrast.mjs` (dev server on :5173),
  which prints every theme's pairs rather than asking you to trust a tally.
  The rungs are tokens, never a `/N` on the class: `-wash` (5%) is the fill
  under prose, `-tint` (20%) a chip's fill or a tinted edge, `-line` (50%) a
  focus or state border and the ring that traces it.
- **Two hover families, chosen by what the rest state is.** `surface-hover` is
  a `ty-primary` tint on _transparent_ — right when the element has no fill of
  its own (`ghost`, list rows) or paints over its parent's fill. When the
  element already has a fill, the hover _replaces_ it, so use the fill's own
  paired token — `bg-control` → `hover:bg-control-hover`, and likewise for
  `secondary`/`primary`. Each is derived _from_ the fill it hovers in
  `base.css`, with the measurements above each token. Do not restate a fixed
  value and do not fade: an alpha fade (`hover:bg-primary/80`) moves the fill
  _toward_ the surface. `node scripts/hover-contrast.mjs` (Storybook on :6006)
  measures every theme × button variant from rendered pixels.
  `hover:bg-surface-card` on an element already on a card is a no-op, and so
  is `hover:border-line-strong` on a bare `border` — it re-sets the colour the
  element already had.
- **A card hovers by lifting** (`--surface-card-hover`): a card is lighter than
  its page on every theme, so raising lightness always widens the separation.
  Tinting toward `ty-primary` walks a light theme's card through its page. A
  hover that must be visible on every theme also needs a page-independent
  channel, such as a border.
- **`--surface-inset` is derived from the card, and its direction flips with the
  page** — darker on a light theme, lighter on a dark one. One rule per side in
  `base.css`; `node scripts/inset-contrast.mjs` (Storybook on :6006) measures
  each theme's well against its own card, and the text ladder over page, card
  and well.
- **`--ring` is the primary's `-line` rung, and the class is bare
  `ring-ring`.** A `/50` on the class halves it again.
- **`bg-control` is the neutral control fill; `bg-input` is a form field.** They
  hold the same value by default, but a theme can split them by overriding
  `--control` alone. Only `bg-control` is meant from `--color-control`.
- `secondary` is the **tinted** low-emphasis fill (`--primary` mixed into
  `--control`), not a neutral grey — the emphasis ladder is `default` (solid
  primary) > `secondary` > `outline` (neutral) > `ghost` (bare). For an inert
  or neutral state reach for `outline`. The tint is capped for contrast, not
  for taste: a stronger wash drops white label text under 4.5:1 on dark themes
  with a light primary.
- **A danger control uses `bg-destructive-soft`, the one OPAQUE fill in the
  system**, with `text-destructive-foreground` on it. A translucent
  `bg-destructive/10` inherits whatever is behind it, so its contrast varied
  with the backdrop; mixing into `--surface-page` makes the pairing a property
  of the palette. Opaque also means **no `backdrop-blur`** on it.
- **A translucent surface sitting on the page needs `backdrop-blur`.**
  `surface-card` carries alpha in most themes, and `input` in most of those;
  without it the background shows through unblurred while every card around it
  is frosted. Controls _nested inside_ an already-blurred card do not need
  their own. Bare `backdrop-blur` is theme-aware (`terminal` → 0,
  `lantern-drift` → 2rem); `backdrop-blur-sm` is not.
- **A borderless panel nested inside a card uses `surface-inset`, not
  `surface-card`.** Card-on-card separates only by compositing the same alpha
  twice, so on an opaque theme the nested panel disappears. A nested panel
  that keeps `surface-card` carries a border.
- **A full-bleed bar across the page uses `surface-float`, not
  `surface-card`** — the sticky nav. The two differ where a theme is
  translucent _and_ sets `--blur: 0` (`terminal`), which would let page text
  read straight through the bar.
- **`scrim` is the one surface NOT derived from `--ty-primary`**, with no
  per-theme override: a modal scrim dims toward black on light and dark themes
  alike. `dialog-overlay.svelte` is its only caller. The dialog PANEL is
  `bg-popover` (→ `--surface-page`), never `surface-card`.
- **`component/ui/sonner/sonner.svelte` deviates from its registry version in
  four ways, and `shadcn add sonner` undoes all four** — check the file after
  re-running the CLI. (1) No `mode-watcher`: the registry's
  `theme={mode.current}` is a light/dark binary, the `dark:` mistake again;
  colours come from tokens. (2) The four severity tints are added, and
  `richColors` is load-bearing: without it sonner paints every severity alike.
  (3) `--border-radius` follows `--radius`. (4) The `loadingIcon` snippet is
  dropped: its `icons/loader-2` import is unresolvable for `npm run depcheck`.
  A floating overlay must not sit on `--surface-card`; `--color-popover` maps
  to `--surface-page` for that reason.
- **`component/ui/tooltip/tooltip-provider.svelte` defaults `delayDuration` to
  150 where the registry defaults it to 0, and `shadcn add tooltip` undoes
  that.** Pass the prop only to deviate from the app's delay.
- **Every form control carries an `id` or a `name`** — a browser warns on one
  with neither. `$props.id()` wherever the component can mount twice.
- Checkboxes use `appearance-auto accent-brand`, not the `@tailwindcss/forms`
  look: the plugin paints a hardcoded white checkmark over `currentColor`,
  which needs a dark fill — impossible on dark themes, where every accent is
  light. `accent-color` hands checkmark contrast to the browser. A checkbox or
  radio styled as a button is a real input stretched invisibly over its label
  (`input-overlay`), with its focus ring on the label via
  `has-focus-visible:`.
- **A composite field rings on its wrapper, not on the input.**
  `number-input.svelte` rings its row with `has-focus-visible:ring-2
has-focus-visible:ring-ring`; the field keeps `outline-none focus:ring-0`
  to drop the UA outline and the forms plugin's non-token ring.
- **An overflowing panel scrolls with `nice-scrollbar` (`base.css`), never the
  native bar** — no palette reaches a UA scrollbar. A region that only scrolls
  also needs `tabindex="0"` (axe `scrollable-region-focusable`), with a scoped
  `svelte-ignore` for `a11y_no_noninteractive_tabindex`.
- **A general-purpose class cluster becomes an `@utility` at its first use
  (AGENTS.md §0), not a wrapper component** —
  `page-column`, `card-shell`, `card-grid` (`card-grid-3`), `list-heading`,
  `count-badge`, `banner-shell`, `field-input`, `range-track`,
  `hint-underline`. A wrapper
  would cost each caller a level it cannot always afford (a heading level, a
  label association).
- **The hand cursor marks anything clickable** — `base.css` puts
  `cursor: pointer` back on every enabled `button` and `[role=button]`, which
  Tailwind v4's Preflight resets. Two `cursor-*` utilities on one element are
  resolved by Tailwind's sort order, not the class attribute's, so never fix a
  wrong cursor by adding a second one.
- Tailwind's scanner is **textual and runs at build time** — a name assembled
  at runtime does not exist. This bites twice: class names (`bg-{x}-500`), and
  `@theme` custom properties, which are tree-shaken to the ones the scanner
  literally saw. Hand-authored declarations in `base.css` are never
  tree-shaken, so build a dynamic `var()` name over those, never over a
  `@theme` alias.
- **Two namespaces, and only one of them is yours to declare.** `base.css` and
  `themes.css` own the _unprefixed_ names (`--danger`, `--ty-primary`,
  `--surface-page`); `tokens.css` maps each to a `--color-*` entry purely to
  generate the utility. So `bg-danger` is the normal way to reach it, and any
  raw `var()` — JS, inline styles, SVG `fill`/`stroke` — names the unprefixed
  one. Never declare a `--color-*` yourself, and never `--color-x:
var(--color-x)`: it resolves only by import order and silently becomes a
  self-referential cycle if that order flips. `--radius` and `--blur` are the
  two deliberate exceptions.
- The scanner also **skips the directory holding the CSS entry point**, so a
  class whose only occurrence is inside `presentation/style/` is never
  emitted — markup belongs anywhere else. That is why `theme.stories.svelte`
  sits in `presentation/`, not `style/`.
- Bare `rounded` and `blur` are re-declared in `tokens.css`, or they bake in
  Tailwind's v3-compat literals and no theme can reach them.
- `rounded-full` is **circles only** — it compiles to a literal, not a
  `--radius-*` lookup, so the square themes would draw pills inside
  hard-cornered cards. Bars, tracks and chips take `rounded-lg`.
- **A length two files both draw from is a custom property on the theme
  class**, and anything that must follow it is a `calc()` off it. A colour that
  is another dimmed is a `color-mix`.
- Adding a theme touches four places: the catalogue in
  `business/model/theme.ts`, a `@custom-variant` in `tokens.css`, a palette
  block in `themes.css`, and (if animated) a file under `style/scenery/`. A
  scenery file that reads a seeded var needs a fifth: its own PRNG stream in
  `presentation/utils/scenery-seed.ts` — `themeRandom(seed, '<name>')`, one
  per theme, so retuning one theme never reshuffles another's arrangement. The
  stream key is a string kept equal to the theme name; renaming a theme is a
  choice between shifting its scenery for every existing seed and letting the
  key drift from the catalogue. Pick one deliberately.
- **`scenery-motion-on` on `<html>` is how a recorded choice outranks the OS**,
  which is why `scenery/index.css`'s `@media (prefers-reduced-motion: reduce)`
  block is _guarded_ by `html:not(.scenery-motion-on)` instead of deleted in
  favour of `.scenery-paused` alone. The query is the only gate for a visitor
  who has recorded nothing (no cookie, or no JavaScript) and for an OS setting
  that flips mid-session. Both classes come from `getSceneryMotionClasses` in
  `business/model/theme.ts` — the server stamp and the store's toggle are one
  mapping.
- **The scenery gutter: a theme's focal object goes beside the content column,
  never behind it.** `.theme-scenery` is `position: fixed; inset: 0`, so an
  object anchored top-centre is drawn under the nav and the first card. Its
  left edge is `--spacer-gutter` in `base.css`. **Below the width where the
  gutter fits the object, do not draw it** — shrinking it loses what it was
  drawn to carry. A soft low-alpha wash with no edge may overlap the column.
- `theme-screenshots.mjs` (dev server on :5173) screenshots every theme plus
  its open theme menu into `screenshots/` — run it after any theme or token
  change and look at the images.
- **No catalogue tallies in prose.** Say "most themes", "every theme", "an
  opaque theme" — never "33 of the 46". Every such count is a lie one theme
  later; the scripts print current numbers on demand. A number a NAMED theme or
  a design constant owns (`terminal`'s `--blur: 0`) is fine.
- **First paint is the page's frame, not a loading string and never a blank
  screen.** Markup that depends on no read (headings, toggles) renders
  unconditionally; a region that would otherwise show a **claim** ("no
  cocktails") gets a gate whose `{:else}` is `skeleton-block` bars inside the
  real card shells, sized from the loaded page. The bars carry `aria-hidden`;
  keep an `sr-only` sentence for screen readers.
- Use the `cn` helper (tailwind-merge + clsx) for conditional classes.
- Avoid `<style>` blocks; prefer Tailwind.
