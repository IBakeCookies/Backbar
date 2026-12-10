# Backlog

Open work only. Delete an item in the change that finishes it; when the app is
done this file is close to empty. Items carry the decisions settled in grilling
until `/plan` turns them into failing tests.

## Features

Ideas, not yet picked:

- Party list, part 2: Missing bottles and Amounts on /party. Part 1, the
  picks with their servings, shipped with `e2e/party-list.e2e.ts`. Decided
  2026-12-09 by the user, with Fable's review:
  - Two parts under the picks. **Missing bottles**: each bottle any pick is
    missing, listed once, with which picks need it, most-needed first, and an
    Add button with an Undo toast, as Buy next has. The list is the plain
    union of each pick's `missing`, by recipe id, so one purchase can fill
    two rows (Lemon and Lemon juice). One Add clears every row it fills, and
    Undo brings them back. A disliked pick counts.
  - **Amounts**: each ingredient's total for the picks' servings, owned or
    not, under the name the recipe uses (Triple Sec, not the Cointreau that
    fills it). One row per ingredient, unit and optional flag; units never
    convert.
  - Optional lines count in Amounts, and their row is marked optional.
  - A total is a range only when one of its lines is a range:
    `formatRange(60, 60)` prints "~60".
  - A top-up reads "Top up", with no number, in one row.
  - Water is listed in Amounts but is never missing.
  - Overrulable calls: Amounts in name order; when nothing is missing, one
    line says so in place of the part.
  - Cases Fable flagged as easy to miss: every pick ready (Amounts still
    lists); a range plus a plain line in one total; 3 × 22.5 ml in German
    ("67,5 ml"); one recipe naming an ingredient twice.
- Buy next weighted by taste: ties in the unlock ranking go to bottles that
  make liked-tag cocktails ready.
- "I made it" log with dates: a "most made" stat on Home and "not made in a
  while" suggestions.
- PWA: install on a phone and run offline (cache the catalogue; photos already
  fall back to the glass icon).

## Platform

- UI for everything above, built with the design skill, not before.
- Prune the Fallow-only style tokens listed in `STYLE.md`.
- A weekly GitHub job that runs `data:update` and opens a PR, once the repo is
  on GitHub.
- Later: a public Vercel deploy. It is blocked on photos: Bar Assistant's carry
  credits but no licence. Find a licence-clear source or drop photos there.
