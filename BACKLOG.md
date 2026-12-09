# Backlog

Open work only. Delete an item in the change that finishes it; when the app is
done this file is close to empty. Items carry the decisions settled in grilling
until `/plan` turns them into failing tests.

## Features

Picked 2026-12-09, in this order:

- Surprise me: one random ready cocktail, honouring the active filters.
- Your own note per cocktail ("less sugar", "Plymouth works better"), stored
  like ratings and carried in the bar backup file.

Ideas, not yet picked:

- Party list: pick several cocktails and a guest count; get the union of
  missing bottles and the total ml per ingredient. Buy next for a chosen menu.
- `/ingredient/[id]`: the cocktails that use it, what buying it makes ready, its
  stand-ins. Linked from `/shelf` rows and recipe rows.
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
