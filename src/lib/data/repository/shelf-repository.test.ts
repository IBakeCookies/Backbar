/* The bottles a user ticks stay on their shelf: saved in IndexedDB in their
   browser, they are still there after a reload, and a stored shelf naming
   something upstream has since removed, or hand-edited into nonsense, reads
   back as only the ingredients the catalogue still has. */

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
