# Backbar

Tell it which spirits and mixers you have; it lists the cocktails you can make
right now, and the ones you are 1, 2, 3, or 4 or more ingredients away from.

![Backbar home: the cocktails a 25-bottle shelf mixes now, the bottles to buy next, and your likes and taste](docs/readme-screenshot.png)

**Status:** in progress. You can tick your bottles on `/shelf` (saved in the
browser), or start with a basic bar of 13 and take off what you don't have, mark one that is running low, and see on `/cocktails` what they mix: ready now, or 1, 2, 3 or 4+
ingredients away, searchable by name, narrowed by ingredient, strength and taste, with
one-click adds; Surprise me opens a random ready one. The search and filters live in the address, so Back, a reload or a
shared link brings them back. Each cocktail has its own page: the recipe, scaled to any number of servings, what on your shelf
fills each ingredient, its photo, a note of your own that saves as you type, and the cocktails most like it, each with how alike it is, as a percent. Start mixing there
shows the recipe full screen, one step at a time with the amounts under each, and keeps the screen on; its last step ends on I made it. Each bottle
has a page too, a click from its `/shelf` row or a recipe: the cocktails with it, what buying it would
make ready, and what it counts as or can be replaced by. Home shows how many cocktails your shelf
mixes, the first few ready, your bottles, each a click from leaving with
Undo, the bottles running low or out until you press Bought or take them off the list, and which bottle to buy next for the most new cocktails. Like or dislike a cocktail on its page:
a disliked one is marked with a thumbs down and keeps its place in your lists, and Home shows your likes, the tags and strength they share, and how
much of every cocktail your shelf mixes, with the bottles your ready cocktails use most. Every cocktail card names what goes in the drink, how it tastes, and whether you liked or disliked it, and puts it on the party list or takes it off. New cocktail on `/cocktails`
adds a recipe of your own (its method, bottles with amounts, and steps), which then counts wherever the catalogue's
do; its page can edit or delete it. Add to party on a cocktail's page or card, or the Add a cocktail field on `/party` itself,
puts it on the party list; the list offers a row of the cocktails you can make now that are not on it yet. On `/party` each pick
has its own servings and says Ready or what it needs, and shows a thumbs up or down if you rated it; beside the picks, Missing bottles lists what they lack and how much, with Add,
Amounts each ingredient's total for those servings and whether to buy it or yours is running low, Batch ahead how to bottle a stirred or built drink before the party (the water to add, freezer or fridge, how much to pour a glass), and Prep the glasses, methods and garnishes. Print list prints what to buy. I made it on a cocktail's page counts each time you mix it, with Undo, and the X beside
the count takes back the last one; Home then lists the
ready cocktails you have not made in 30 days, your five most made, and how many of the official IBA cocktails you have made, with a link to their list, `/iba`: IBA's three groups, the ones you made ticked with the day, the others Ready or with how many ingredients they lack. The Bar backup menu exports your bottles,
ratings, own cocktails, notes, party list, what you made and what is running low as a file, and imports one into any browser; a dot on it means three or more changes are not exported yet. Its Share bar sends a link to your bottles: a friend who opens it sees what they make, page to page, and their own bar stays as it was. Install it from the browser's menu and it runs as an app on your phone, in the language you installed it in, and opens with no connection. Cocktail data comes from [Bar Assistant](https://github.com/bar-assistant/data)
(MIT), plus a few advocaat drinks of our own.

The public site runs on Vercel, which deploys every push to `main` (its Git integration); it shows
each cocktail's glass instead of the Bar Assistant photos, whose credits are not licences. The dev
server keeps them, and so does a build with `WITH_PHOTOS=1`.

## Run it

Everything runs in Docker — no node or npm needed on the host.

| Command      | Does                                                                |
| ------------ | ------------------------------------------------------------------- |
| `make dev`   | dev server with HMR on http://localhost:5173                        |
| `make test`  | `check` + `lint` + `depcheck` + server unit tests                   |
| `make e2e`   | browser unit projects + Playwright e2e; reports land in test-result |
| `make deps`  | after a `package.json` change: rebuild and renew `node_modules`     |
| `make shell` | a shell in the dev image, source mounted                            |
| `make down`  | stop everything and drop the `node_modules` volume                  |

Without Docker, the npm scripts work directly on the host (node 26):

```sh
npm ci
npm run dev        # http://localhost:5173
npm run check && npm run lint && npm run depcheck
npm run test:unit -- --run
npx playwright install chromium && npm run test:e2e
npm run storybook  # http://localhost:6006
npm run screenshot:readme  # rebuilds and re-shoots the image above and the link preview
```

## Stack

SvelteKit 3 + Svelte 5 (runes), Tailwind 4 with shadcn-svelte components,
Paraglide i18n (`en` at `/`, `de` at `/de/*`), Vitest (node, browser and
Storybook projects), Playwright, eslint + dependency-cruiser layer rules.

Contributing, or working on it with an agent: start at [AGENTS.md](AGENTS.md).
