# Backlog

Open work only. Delete an item in the change that finishes it; when the app is
done this file is close to empty. Items carry the decisions settled in grilling
until `/plan` turns them into failing tests.

## Features

Picked, waiting for `/plan`:

- Party page redesign, part 2. Part 1 was planned 2026-12-10 in
  `e2e/party-list.e2e.ts`. The look is on the canvas
  https://claude.ai/artifact/XxPQv6AxhRVyG2H98r5GEs, boards Empty and
  Empty-phone.
  - An "Add a cocktail" field on /party. Typing lists the matching cocktails
    not yet on the party list as buttons under the field, like the /cocktails
    ingredient picker (not a combobox). A click or Enter adds the first one at
    one serving, and the field clears.
  - An empty party list keeps its message and Browse cocktails, and adds Ready
    now: one grid row, as on Home (`watchGridColumns`, 4/3/2 columns, 1 on a
    phone), plus See all N. It uses the same CocktailCard, with an Add to
    party button under each.

- Buy next weighted by taste, picked 2026-12-10: among bottles that make
  equally many cocktails you don't dislike ready, the one making more
  liked-tag cocktails ready goes first. Liked tags are You like's top 5; a
  bottle counts the ready cocktails carrying one. Order: not-disliked count →
  taste → disliked count → brings closer → id. A silent reorder, no copy.

Ideas, not yet picked:

- PWA: install on a phone and run offline (cache the catalogue; photos already
  fall back to the glass icon).

## Platform

- UI for everything above, built with the design skill, not before.
- Prune the Fallow-only style tokens listed in `STYLE.md`.
- Unit tests in `party.test.ts` for `findUnfilledOptionalIds`, `countPartyServings` and
  `listPartyGarnishes` (the Shelf column's optional check and the Prep counts); only
  `e2e/party-list.e2e.ts` covers them.
- A weekly GitHub job that runs `data:update` and opens a PR, once the repo is
  on GitHub.
- Later: a public Vercel deploy. It is blocked on photos: Bar Assistant's carry
  credits but no licence. Find a licence-clear source or drop photos there.
