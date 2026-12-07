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
		await shelf.$updateShelfIngredient('gin');
		await shelf.$updateShelfIngredient('lime');

		expect([...((await shelf.$readShelf()) as string[])].sort()).toEqual(['gin', 'lime']);
	});

	it('keeps the shelf across a reload', async () => {
		const before = await openFreshBrowser();
		await before.$updateShelfIngredient('gin');
		await before.$updateShelfIngredient('lime');
		const after = await reload();

		expect([...((await after.$readShelf()) as string[])].sort()).toEqual(['gin', 'lime']);
	});

	it('removing one ingredient keeps the others', async () => {
		const shelf = await openFreshBrowser();
		await shelf.$updateShelfIngredient('gin');
		await shelf.$updateShelfIngredient('lime');
		await shelf.$deleteShelfIngredient('gin');

		expect(await shelf.$readShelf()).toEqual(['lime']);
	});

	// Two tabs ticking the same bottle.
	it('saving an ingredient already on the shelf keeps it once', async () => {
		const shelf = await openFreshBrowser();
		await shelf.$updateShelfIngredient('gin');
		await shelf.$updateShelfIngredient('gin');

		expect(await shelf.$readShelf()).toEqual(['gin']);
	});
});
