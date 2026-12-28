# Testing and verification

R6 and the verification gate, in full. Read with the root
[AGENTS.md](../AGENTS.md).

## R6 — Test first: write it, watch it fail, then implement

No exceptions for "small" — where "small" means a small _behaviour_ change, not
a small diff. A one-line fix to a model is a behaviour change and takes a test;
retitling a card, adding a translation key or renaming a token is not, and
takes none (the reviewer table below draws the same line).

The test comes **before** the implementation, and you must **see it fail for
the reason you expect** — not error out on a typo, a missing import, or a
locator that never matched. A test written after the code is a description of
whatever the code happens to do; only a test you watched go red proves it can
catch the thing coming back. If the "failure" is anything other than the
behaviour being absent, the test is wrong — fix it before touching the
implementation.

Pick the level:

| Change                            | Test                                                   |
| --------------------------------- | ------------------------------------------------------ |
| Model / pure helper               | `*.test.ts` beside it, asserting the identity or bound |
| Repository, cookie parsing        | `*.test.ts` beside it                                  |
| Store (needs a component context) | `*.svelte.spec.ts` + a `*.test-harness.svelte`         |
| Component                         | `play` function on its story (`storybook` project)     |
| Component, not story-expressible  | `*.svelte.spec.ts` — module mocks, rerender, head      |
| A user-visible flow               | `e2e/*.e2e.ts`                                         |

An e2e file is named for a **feature**, not a route: a feature's tests live in
exactly one file, whichever routes exercise them. Every suite but
`offline-app.e2e.ts` runs with the service worker blocked, and all of them with
reduced motion, so the scenery is paused (`playwright.config.ts`): a test of
moving scenery has to turn motion back on.
A helper two e2e files share lives in `e2e/<name>.ts` and is imported as
`#e2e/<name>.ts`, since relative imports are banned.

**Check for existing coverage first; when there is none, adding it is part of
the change, not a follow-up:**

- **Fixing a bug** — write the reproduction first and let it dictate the test.
- **Adding a feature** — it ships with tests for its own behaviour, including
  the empty, failed and boundary cases, each at its level below.
- **Refactoring** — pin the behaviour _before_ moving it: add the test against
  the OLD code, confirm it passes, then refactor.
- **Moving logic between layers** — coverage moves with it. Re-assert wherever
  the logic landed.

If a change genuinely cannot be tested, say so explicitly and why — usually a
sign it is in the wrong file (R2).

### An e2e test is a flow, a unit test is a behaviour

Every e2e test pays for a browser and several page loads; an assertion on a
page that is already open is close to free.

- **A new e2e test needs a new starting state or a new user action.** One more
  fact about the same state is one more `expect.soft` in the test that already
  opens it — soft, so a failure still names every fact that broke. The copy,
  the number formats and the German page are facts like any other.
- **The cases of a calculation — ties, caps, bounds, empty input — are unit
  tests beside the model.** The e2e asserts one result, to prove it reaches the
  page.
- **Before deleting an e2e assertion, name the test that still covers it.**

`e2e/bar-stats.e2e.ts` is the shape to copy.

### A test that is hard to arrange is a design report

Code you can only test by mocking a module is usually in the wrong
**signature**. The tell is reaching for `vi.mock` to build the **arrange**
rather than to silence a side effect — you cannot vary an input you cannot
pass. The fix is a parameter: `ThemeStore` takes its two appearance snapshots
as constructor arguments, whose precedence no test could set up while the store
read `document.cookie` itself.

Mocking is not itself the smell: silencing I/O, freezing a clock or stubbing a
write you are about to assert on stays correct — `theme-store.svelte.spec.ts`
mocks the appearance repository's write side, and only that.

Test the invariant, not the implementation. `vite.config.ts` sets
`expect.requireAssertions: true`; a test with no assertion fails.

### The vitest projects and Storybook

Three projects: `server` (node, `*.test.ts`), `client` (real chromium,
`*.svelte.{test,spec}.ts`), `storybook` (every story rendered as a smoke test,
its `play` run).

`.storybook/preview.ts` builds the theme toolbar from the catalogue in
`business/model/theme.ts` and stamps the theme classes onto `<html>` the way
`hooks.server.ts` does, plus the scenery layer at a fixed seed.
`presentation/theme.stories.svelte` is the componentless one: a tall page for
judging a theme's background, scenery and token swatches.

`@storybook/addon-a11y` runs axe on every story with `test: 'error'` — an a11y
violation **fails CI**. `theme.stories.svelte` opts out of `color-contrast`
only, because it renders every fill/ink pair on purpose. Axe sees only the
toolbar default (`DEFAULT_THEME`) and only a story's rest state; the other
themes and the hover states are the contrast scripts' job (STYLE.md).

- **A note in a story file never goes in an HTML comment.** Svelte CSF
  writes the last markup comment it walked past into the next story's docs
  description. Put it at the top of the story's `play` body, inside its `args`,
  or in the module script labelled `// <Story name="…"> — …`.
- **A story that opens a dialog** reaches its content through
  `within(document.body)` (it is portalled), asserts `toBeInTheDocument` rather
  than `toBeVisible` (it fades in), and closes what it opens. bits-ui's scroll
  lock puts `pointer-events: none` on the body; `preview.ts`'s `beforeEach`
  clears it so no story inherits another's lock.
- **A component whose root is an `<li>`** is rendered inside a list in its
  story (`render: template` in `defineMeta`), or axe flags an orphan list item.

## The five commands

These define green, and CI (`.github/workflows/ci.yml`) runs all of them:

```sh
npm run check      # paraglide + svelte-check + tsc over scripts/, e2e/ and the worker — 0 errors
npm run lint       # prettier --check, eslint, brief-size, comment-density, file-names
npm run depcheck   # dependency-cruiser: layer direction, no cycles, no orphans
npm run test:unit -- --run
npm run test:e2e
```

In Docker: `make test` is `check` + `lint` + `depcheck` + the `server`
project; `make e2e` is the browser projects plus Playwright. The npm scripts
also run on the host when Docker is not available.

**An agent runs three of the five; `lint` and `test:e2e` are the user's and
CI's.** Those two re-prove the whole tree to check one diff, and `test:e2e`
drives a browser. The other three are cheap:

- **`npm run check`** — the only type check there is. eslint enables
  `ts.configs.recommended` and no type-checked rule set, so nothing else sees a
  type error. Run it yourself; the `Stop` hook is the backstop.
- **`npm run depcheck`** — the half of R1 eslint cannot see.
- **The test file you wrote or touched**, because R6 is not satisfiable
  otherwise (`npm run test:unit -- --run path/to/file`;
  `npx playwright test e2e/<file>` for a flow, which builds the app and serves
  it on 4173 first — so nothing else may build while it runs).
- **`npx prettier --write`** on the files you touched (never the tree).

The `Stop` hook (`.claude/hooks/verify-before-finish.mjs`) blocks finishing
while `prettier --check` or `eslint` fail on the changed files, `check` fails,
or `brief-size`, `comment-density` or `file-names` fail. `check` and the doc
scripts read the whole tree, so a failure you did not cause still blocks you
until it is fixed; `check` sits out stops where only `.md` changed. The hook
stands aside on a second stop so it can never loop.

Then hand over saying **what you ran and what you did not**. "Tests pass" means
the file you ran; do not report a green tree you never saw.

Notes on `check`:

- `tsconfig.tooling.json` type-checks `scripts/`, `e2e/` and `.storybook/`,
  which `tsconfig.json`'s `include` leaves out.
- `tsconfig.worker.json` type-checks `src/service-worker.ts` with worker
  globals; `tsconfig.json` excludes it, as Kit 3 requires.
- There is no `svelte.config.js`: Kit 3 refuses to build with one. svelte-check
  and eslint read the compiler options from `vite.config.ts`.
- **A message value in `messages/*.json` must not end with `@`.** Paraglide
  inlines it into a JSDoc table where `@"` is an unterminated tag, so `check`
  fails inside generated code. Mid-value is fine.

`depcheck` catches what eslint cannot. `no-restricted-imports` matches the
`#lib/...` **specifier string**, so a dynamic `import('#lib/data/...')` is
invisible to it. `.dependency-cruiser.cjs` resolves modules to disk; its
directional rules (`data-not-to-upper-layers`, `business-not-to-presentation`,
`presentation-not-to-data`, `presentation-not-to-business-model`) are all
errors. One gap: the Svelte compiler strips `import type` before
dependency-cruiser parses a `.svelte` file, so a type-only crossing from a
component is eslint's alone.

`eslint .` is clean: zero errors and **zero warnings** — there is no warning
baseline. `max-depth` is `['error', 3]`. To stay inside it in a search loop,
fold the guard into the loop: an `if (…) push` over a range becomes a
`filter`, and a `break` becomes a conjunct of the `while` it breaks out of.

`npm run depgraph` renders `dependency-graph.svg` (needs graphviz); it is
gitignored and published by CI as an artifact.

Every test artefact lands under the gitignored `test-result/`: `unit/`,
`coverage/` (CI only; `npm run test:coverage` locally), `e2e/`. Coverage is a
number to read, not a gate. Playwright traces and videos are `on-first-retry`:
CI retries twice, so a CI failure ships both; locally, re-run the file with
`--trace on`.

## The reviewer pass

**Before reporting the work as done, dispatch a read-only reviewer subagent
over the working diff.** A reviewer reading the diff cold is the only step that
catches a wrong invariant, a rule quietly broken, or a test that asserts the
implementation instead of the behaviour.

**Scope it by blast radius, and say which you picked:**

| The diff touches                                           | Review                                   |
| ---------------------------------------------------------- | ---------------------------------------- |
| `business/`, `data/`, or any user-visible behaviour        | Full reviewer pass. No exceptions        |
| Copy, translations, comments, tokens, story fixtures, docs | None. Re-read the diff yourself and ship |

If you are arguing about which row a diff falls in, it is the first row. A
rename that crosses layers is not "copy"; a "styling" change that moves a
conditional is not styling.

**Give it the root `AGENTS.md` and the layer file for what the diff touches**,
and scope it to two things:

1. **Bugs** — a reachable input or click order that produces a wrong result or
   loses the user's input. A bug report must name the inputs and the wrong
   outcome.
2. **Inconsistencies** — the diff contradicting itself, the rules, or
   `STYLE.md`. A comment that no longer describes its code. A test that passes
   whether or not the behaviour works. A second copy (R3) of a predicate,
   default or format: have it grep for one.

**Ask it explicitly NOT to suggest improvements, hardening, extra abstraction,
or additional tests beyond a missing one for behaviour the diff changed.** Tell
it that "no defects" is a valid, expected outcome.

Then, on the way back:

- **Verify each claim against the code before acting on it.**
- **Fix bugs. Decline the rest, out loud, in one line each.** §0 outranks a
  real finding that is not a bug in what was asked for.
- **One review pass per change.** Re-reviewing your own fixes does not
  converge — it accretes.

## Driving the real app

See the `verify` skill. A long-running dev server is **not a valid test
target** after a batch of edits — it serves a stale module graph and produces
failures that do not reproduce. Verify against
`npm run build && npx vite preview`, or a freshly started dev server.
