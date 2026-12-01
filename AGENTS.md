# AGENTS.md — working rules for Cocktail Finder

The brief every change reads. It holds the **rules**; the argument behind each
one lives in the file that owns it, and you read that file only when your task
touches its area.

## The documentation

| File                                                               | Read it when                                                                                  |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| **this file**                                                      | always                                                                                        |
| [`src/lib/data/AGENTS.md`](src/lib/data/AGENTS.md)                 | touching repositories, cookies, storage, persisted shapes                                     |
| [`src/lib/business/AGENTS.md`](src/lib/business/AGENTS.md)         | touching models, stores, the business-layer root                                              |
| [`src/lib/presentation/AGENTS.md`](src/lib/presentation/AGENTS.md) | touching routes, components                                                                   |
| [STYLE.md](src/lib/presentation/style/STYLE.md)                    | touching markup, classes, tokens, themes                                                      |
| [docs/testing.md](docs/testing.md)                                 | writing a test, verifying, or dispatching the reviewer                                        |
| [docs/design.md](docs/design.md)                                   | arguing about where code goes, a split, or an abstraction                                     |
| [docs/deployment.md](docs/deployment.md)                           | touching SSR, locales, the adapter, Docker                                                    |
| [`.claude/skills/`](.claude/skills/)                               | the workflow: `plan` writes the failing tests, `build` makes them green, `refactor`, `verify` |
| [README.md](README.md)                                             | user-facing: what the app does and how to run it                                              |
| [BACKLOG.md](BACKLOG.md)                                           | picking the next piece of work; open items only, delete one in the change that finishes it    |

New durable knowledge goes in the file that owns the area, never in a new
top-level `.md` (BACKLOG.md holds open work, not knowledge). **This file keeps statements; every "because" longer than a
line belongs in the topic file.** `scripts/brief-size.mjs` budgets every rules
file in the table (not README, BACKLOG or the skills), and `npm run lint` fails when one
is over. Raising a budget is a decision made in the commit that spends it.

Feature specs do not exist yet; a planned change is its failing tests
(`.claude/skills/plan`).

---

## 0. Less code, fewer bugs

The rule that outranks every rule below: **build the simplest thing that does
what was asked, and nothing else.** Think like an architect about where code
goes; do not let that turn into building for a future nobody has asked for.

- **Ship the ask, not the ask plus your improvements.** Flags, live regions,
  extra guards and defensive branches that were not asked for are not free —
  every one is state to reason about, a comment to keep true, and a test to
  maintain.
- **Extract common, general-purpose code at the first caller.** Code that is
  not specific to the feature using it — a formatter, a set operation, a cookie
  helper, a matcher — goes into its own shared module the first time it is
  written, with its interface shaped for that first caller. Waiting for a
  second caller does not work: you never see it coming, and the inline copy is
  how the same logic ends up written twice. What still waits for a real caller
  is **capability**: no parameter, option, branch or mode that no caller uses.
  Generality that keeps the same functionality and makes the caller shorter is
  free (`delete(start, end)` over `backspace(cursor)`); generality that adds a
  capability nobody asked for is what this rule bans. A module with one caller
  is fine when what it holds is general-purpose; a one-caller _wrapper_ or
  pass-through is still shallow ([docs/design.md](docs/design.md)).
- **Complexity needs a reachable failure to justify it.** If you cannot name
  the inputs and the wrong outcome, the branch does not go in. "Defensive" is
  not a reason; unreachable code is a lie about what can happen.
- **Comments earn their length.** One or two lines saying _why_, where the code
  cannot. Three kinds never earn it: **archaeology** (a date, "used to", what
  the code was before — git holds that), **restatement** (what the signature,
  type, name or class already says), and **a rule a rules file already holds**
  (cite it in one line, or say nothing). A paragraph justifying a decision
  means the decision is too clever — simplify the code — or the justification
  is durable and belongs in the rules file that owns it.
  `scripts/comment-density.mjs --check` budgets **components only**; in a `.ts`
  module the volume is yours to hold.
- **When you notice something unrelated, say it; do not fix it.** A finding
  reported costs a sentence. A finding fixed costs a review, a test, and a
  larger diff for the thing you were actually asked to do.
- **Documentation is the exception: fix it, in the same change.** A rule in any
  file above that your change makes false — or that you discover was already
  false — is corrected in the diff that found it. Cite a document by section,
  never by line: a `file:line` address goes stale silently.

Deleting code to satisfy this rule is progress, not lost work. The vocabulary —
depth, information hiding and its four leaks, general interface / specific
functionality — is in [docs/design.md](docs/design.md).

---

## 1. Hard rules

**R1 — Layers point one way: presentation → business → data.** `presentation`
(and `src/routes`, the hooks) never imports `$lib/data/*`. `business` never
imports `$lib/presentation/*` — a presentation concern a store needs (a toast,
copy) is an injected thunk. `data` never imports upward; model defaults it
needs are passed in as parameters. `src/lib/logger.ts` sits below all three and
is the only file allowed to touch `console` (`scripts/` and `.claude/hooks/`
aside). Detail per layer: [data](src/lib/data/AGENTS.md),
[business](src/lib/business/AGENTS.md),
[presentation](src/lib/presentation/AGENTS.md).

Enforced twice, and the two catch different things — eslint on the specifier
string, dependency-cruiser on disk (`npm run depcheck`).
[docs/testing.md](docs/testing.md) says which catches what.

**R2 — Routes and components hold no logic.** A `+page.svelte` may hold markup,
UI-only state (a draft's values, toggles, view preferences), formatters and thin
`$derived` aliases of a store. Model orchestration, persistence, threshold
policy and a save that picks which write to make go in a module — the table is
in [presentation/AGENTS.md](src/lib/presentation/AGENTS.md). Reads end at a
store: `presentation-not-to-business-model` is an error, and so is an `await`
or a `.then()` inside a route or component `$effect`. If you cannot test it at
any level in R6's table, it is in the wrong file.

**R3 — One definition per concept.** A mapping, threshold, join or format used
by two subsystems is exported once, never mirrored — a second copy is a defect
the moment it exists, because nothing says the two agree. If you catch
yourself writing "mirrors", "same as", or "keep in sync with" in a comment,
export the thing instead.

Three questions that get confused with each other:

- _Should this fact live in one place?_ **At the first mirror** — the rule
  above.
- _Should this code be a shared module?_ **At the first caller, when it is
  general-purpose** (§0). The test is whether the code knows the feature
  calling it: a function that needs only its arguments goes to a shared module
  (`utils/` of the layer that owns it); one that reads the feature's state
  stays with the feature.
- _What shape should this function take and return?_ **At the first caller,
  always.** An interface shaped around one caller's gesture leaks that caller's
  decision into the callee ([docs/design.md](docs/design.md)).

**R4 — Model inputs are persisted data, not preferences.** Anything a
calculation reads is persisted through a data-layer repository and **validated
on read, in the business layer that owns the shape** — persisted values are
user-reachable. No store talks to a storage API directly. Cookies only for what
SSR needs before hydration. Tiers and validators:
[data/AGENTS.md](src/lib/data/AGENTS.md).

**R5 — Business code does not import SvelteKit routing.** Stores take what they
need as arguments — `ThemeStore` takes both appearance snapshots — so they stay
testable without module mocks. `$app/environment`'s `browser` is fine where a
module really runs in both places, but **never inside an `$effect`**.
[business/AGENTS.md](src/lib/business/AGENTS.md).

**R6 — Test first: write it, watch it fail, then implement.** No exceptions for
"small", where small means a small _behaviour_ change and not a small diff. You
must see it fail for the reason you expect. Levels and the reviewer pass:
[docs/testing.md](docs/testing.md).

---

## 2. Conventions

Enforced by eslint, prettier and `scripts/file-names.mjs`, except
abbreviations, boolean prefixes and import order.

### Naming

- No abbreviations.
- Files and folders: singular, `kebab-case` — except where a tool dictates the
  name (`+page.svelte`, `(app)/`, dot files, the uppercase `.md` rule files).
- Slot names and emitted events: `kebab-case`.
- Functions: _imperative verb + object [+ from|to|by + target]_ — `getUser()`,
  `addItemToCart()`, `sortCompaniesByName()`.
- **Booleans start with `is`, `has` or `with`** — `isOpen`, `hasUser`,
  `withAutoLoad` — so the name reads as a claim, never a command. `can` /
  `must` / `should` where the modal is the accurate verb. A component's own
  mount-time copy of such a prop keeps the plain word
  (`isOpen` → `let open = $state(isOpen)`). Coerce with `Boolean(x)`, never
  `!!x`.
- Data-layer controllers start with `$` + a verb — `create`, `read`, `update`,
  `delete`, `export`, `import`, `restore`; an upsert is `$updateX`. Inside
  `.svelte`/`.svelte.ts` the `$` prefix is reserved for runes, so import the
  repository as a namespace ([data/AGENTS.md](src/lib/data/AGENTS.md)).

### Code

- Named exports only; default exports are for Svelte components. Root
  `*.config.{js,ts}` and `.storybook/` are exempt: their tool dictates it.
- Import through `$lib`, never a relative path — including a sibling.
  Exemptions where the alias does not resolve: `./$types` (generated per
  route), `e2e/` (Playwright has no Vite aliases), `.storybook/`, and
  `component/ui/` (`shadcn add` rewrites those barrels relative).
- `const` over `let`. Early returns over nested `if`.
- One responsibility per function. A function that _does_ something is an
  **action**; one that _reacts_ is a **handler**, named `onClick`,
  `onInputChange`. Handlers only handle — they compose actions.
- **Imports**, in order: types → external libs → internal helpers → data layer →
  business layer → presentation.
- User-facing text goes through paraglide (`m.key()`), with the key in both
  `messages/en.json` and `messages/de.json`.

Store conventions — `setXStore()`, loaded-ness as a field — are in
[business/AGENTS.md](src/lib/business/AGENTS.md). Component conventions are in
[presentation/AGENTS.md](src/lib/presentation/AGENTS.md).

---

## 3. Verification

Five commands define green (`check`, `lint`, `depcheck`, `test:unit`,
`test:e2e`) and CI runs all of them. **An agent runs three: `check`,
`depcheck`, and the test file it touched** (R6 is not satisfiable otherwise) —
plus `npx prettier --write` on the files you touched, never the tree. `check`
is the only type check the repo has. **`lint` and `test:e2e` are the user's and
CI's**: they re-prove the whole tree to check one diff.

Everything runs in Docker (`make test`, `make e2e`); when Docker is not
available, the same npm scripts run on the host with node ≥ 22.

A `Stop` hook blocks finishing while `prettier --check` or `eslint` (on the
files you changed), `check`, or the three doc scripts fail. `depcheck` and the
test run are yours to remember.

**Before reporting the work as done, dispatch a read-only reviewer subagent
over the working diff** — unless the diff is only copy, translations, comments,
tokens, story fixtures or docs. Scope it to bugs and inconsistencies, give it
this file plus the layer file for what the diff touches, and decline every
finding that is not a bug, out loud, in one line each. Then hand over saying
**what you ran and what you did not**.

The commands in full and the reviewer brief:
[docs/testing.md](docs/testing.md).

---

## 4. Settled decisions — do not re-litigate

Each layer file ends in a **Settled decisions** section, and
`docs/deployment.md` is one from top to bottom. Read the one for the area you
are about to change _before_ proposing a change to it. Do not index them here:
a copy of those headings is a second definition of the same fact (R3).

[data](src/lib/data/AGENTS.md) · [business](src/lib/business/AGENTS.md) ·
[UI](src/lib/presentation/AGENTS.md) · [serving](docs/deployment.md)

A decision that rests on a property of the code (a cost, an ordering) names the
test that pins it, because the property goes false in diffs that never read the
decision.
