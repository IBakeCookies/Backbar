---
name: verify
description: How to build, launch, and drive the Cocktail Finder app to verify changes end-to-end in a real browser.
---

# Verifying Cocktail Finder changes

## Launch

`make dev` (Docker) or `npm run dev` (host) — Vite on http://localhost:5173.
Often already running — check first:
`curl -s -o /dev/null -w "%{http_code}" http://localhost:5173/`. After a batch
of edits, restart it or use `npm run build && npx vite preview` (port 4173): a
long-running dev server serves a stale module graph (docs/testing.md).

Storybook: `npm run storybook` on http://localhost:6006.

## Theme sweep

After any theme/token change: `node scripts/theme-screenshots.mjs` (dev server
on :5173) screenshots every theme plus its open theme menu into
`screenshots/`; then Read them. The contrast instruments are in STYLE.md.

## Drive (Playwright)

Playwright is a devDependency; chromium installs under `~/.cache/ms-playwright`
(`npx playwright install chromium`). **Gotcha:** where NSS/NSPR aren't
installed system-wide, the headless shell fails with
`libnspr4.so: cannot open shared object file`, and there's no sudo. Fix without
root — download the debs and point `LD_LIBRARY_PATH` at the extracted libs:

```bash
mkdir -p "$SCRATCH/libs" && cd "$SCRATCH/libs"
apt-get download libnspr4 libnss3
for f in *.deb; do dpkg-deb -x "$f" extracted/; done
LD_LIBRARY_PATH="$SCRATCH/libs/extracted/usr/lib/x86_64-linux-gnu" node script.mjs
```

In the script, resolve playwright from the project (scripts live in the
scratchpad, outside the repo):

```js
import { createRequire } from 'module';
const require = createRequire('/home/shadi/hobby/cocktail-finder/package.json');
const { chromium } = require('playwright');
```

## Flows worth driving

- **Theme**: open the palette menu in the nav, pick a theme; `<html>` carries
  its classes, and a full reload keeps it (the `theme` cookie, stamped
  server-side — no flash of the default).
- **Language**: switch to Deutsch; the URL gains `/de`, copy changes without a
  reload, and the theme survives the switch.
- **First visit**: a fresh context with `colorScheme: 'dark'` and no cookie
  renders the dark default before hydration.
- **Scenery**: pause/resume animations and reroll the scenery from the theme
  menu; a reload keeps both.
