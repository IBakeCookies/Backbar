/* The bottles a user ticks stay on their shelf: saved in IndexedDB in their
   browser, they are still there after a reload, and a stored shelf naming
   something upstream has since removed, or hand-edited into nonsense, reads
   back as only the ingredients the catalogue still has.

   Tests: src/lib/data/repository/shelf-repository.test.ts (this file),
     src/lib/business/model/shelf.test.ts
   Pins: none.
   Out of scope:
   - A ShelfStore, quick add, Undo and removal: they arrive with the first
     page that edits the shelf (`/shelf`, per the design canvas).
   - Bar export and import (BACKLOG.md, Release 3).
   - Zenith's stale-build reload (`reloadStaleBuild` and its two storage
     markers): it heals a schema bump, and the shelf is schema version 1.
     Port it with the first bump.
   Read before building:
   - /home/shadi/hobby/zenith/src/lib/data/storage/indexed-db.ts: port
     `openDatabase` (cached handle, `onversionchange` close) and `withStore`
     into src/lib/data/storage/indexed-db.ts, with one object store.
   - /home/shadi/hobby/zenith/src/lib/data/repository/settings-repository.ts:
     the repository shape to follow.
   - /home/shadi/hobby/zenith/src/lib/data/AGENTS.md, the IndexedDB bullet of
     "R4" and "R8 — Changing the IndexedDB schema": "Fallow's IndexedDB rule"
     the backlog asks to bring back. Port them into src/lib/data/AGENTS.md
     (whose R4 says the backend is recorded when the first shape lands),
     minus any sentence about code this change does not port.
   - src/lib/data/AGENTS.md, "Validate on read": `resolveShelf` is that
     validator for this shape.
   Decisions:
   - `$readShelf(): Promise<unknown>` and `$updateShelf(ingredientIds)`, read
     all and replace all. Validation is `resolveShelf(stored, ingredientIds)`
     in business/model/shelf.ts, which takes the catalogue's ids as a set, so
     it needs no catalogue loader yet. Rejected: per-ingredient add/delete
     controllers, because nothing calls them until the store exists.
   - The shelf holds ingredient ids only, in no particular order.
   - `fake-indexeddb` is already a dev dependency (added by /plan). */

import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';

async function openFreshBrowser() {
	globalThis.indexedDB = new IDBFactory();

	return reload();
}

/** A new page load: fresh modules, same browser storage. */
async function reload() {
	vi.resetModules();

	return import('#lib/data/repository/shelf-repository.ts');
}

describe('shelf-repository', () => {
	it('reads an empty shelf on first run', async () => {
		const shelf = await openFreshBrowser();

		expect(await shelf.$readShelf()).toEqual([]);
	});

	it('reads back the ingredients it saved', async () => {
		const shelf = await openFreshBrowser();
		await shelf.$updateShelf(['gin', 'lime']);

		expect([...((await shelf.$readShelf()) as string[])].sort()).toEqual(['gin', 'lime']);
	});

	it('keeps the shelf across a reload', async () => {
		const before = await openFreshBrowser();
		await before.$updateShelf(['gin', 'lime']);
		const after = await reload();

		expect([...((await after.$readShelf()) as string[])].sort()).toEqual(['gin', 'lime']);
	});

	it('replaces the whole shelf on save', async () => {
		const shelf = await openFreshBrowser();
		await shelf.$updateShelf(['gin', 'lime']);
		await shelf.$updateShelf(['light-rum']);

		expect(await shelf.$readShelf()).toEqual(['light-rum']);
	});

	it('saves an emptied shelf', async () => {
		const shelf = await openFreshBrowser();
		await shelf.$updateShelf(['gin']);
		await shelf.$updateShelf([]);

		expect(await shelf.$readShelf()).toEqual([]);
	});
});
