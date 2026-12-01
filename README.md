# Cocktail Finder

Tell it which spirits and mixers you have; it lists the cocktails you can make
right now, and the ones you are 1, 2, 3 or 4 ingredients away from.

**Status:** scaffold. The app shell (SvelteKit, 46 themes, English and German,
Storybook, tests, Docker) is in place; the cocktail features are specified next,
as failing tests.

## Run it

Everything runs in Docker — no node or npm needed on the host.

| Command      | Does                                                                |
| ------------ | ------------------------------------------------------------------- |
| `make dev`   | dev server with HMR on http://localhost:5173                        |
| `make test`  | `check` + `lint` + `depcheck` + server unit tests                   |
| `make e2e`   | browser unit projects + Playwright e2e; reports land in test-result |
| `make prod`  | production build (adapter-node) on http://localhost:3000            |
| `make deps`  | after a `package.json` change: rebuild and renew `node_modules`     |
| `make shell` | a shell in the dev image, source mounted                            |
| `make down`  | stop everything and drop the `node_modules` volume                  |

Without Docker, the npm scripts work directly on the host (node ≥ 22):

```sh
npm ci
npm run dev        # http://localhost:5173
npm run check && npm run lint && npm run depcheck
npm run test:unit -- --run
npx playwright install chromium && npm run test:e2e
npm run storybook  # http://localhost:6006
```

## Stack

SvelteKit 2 + Svelte 5 (runes), Tailwind 4 with shadcn-svelte components,
Paraglide i18n (`en` at `/`, `de` at `/de/*`), Vitest (node, browser and
Storybook projects), Playwright, eslint + dependency-cruiser layer rules.

Contributing, or working on it with an agent: start at [AGENTS.md](AGENTS.md).
