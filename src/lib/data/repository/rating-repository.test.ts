/* A user's likes and dislikes stay theirs: saved in IndexedDB in their
   browser, they are still there after a reload. A browser that saved a shelf
   before ratings existed starts saving ratings and keeps its shelf. */

import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';

async function openFreshBrowser() {
	globalThis.indexedDB = new IDBFactory();

	return reload();
}

/** A new page load: fresh modules, same browser storage. */
async function reload() {
	vi.resetModules();

	return import('#lib/data/repository/rating-repository.ts');
}

/** The database as the build before ratings left it: version 1, Gin on the shelf. */
async function openBrowserWithOnlyAShelf() {
	globalThis.indexedDB = new IDBFactory();

	await new Promise<void>((resolve, reject) => {
		const request = indexedDB.open('backbar', 1);

		request.onerror = () => reject(request.error);
		request.onupgradeneeded = () => request.result.createObjectStore('shelf');

		request.onsuccess = () => {
			const transaction = request.result.transaction('shelf', 'readwrite');

			transaction.objectStore('shelf').put('gin', 'gin');
			transaction.onerror = () => reject(transaction.error);

			transaction.oncomplete = () => {
				request.result.close();
				resolve();
			};
		};
	});

	return reload();
}

describe('rating-repository', () => {
	it('reads no ratings on first run', async () => {
		const ratings = await openFreshBrowser();

		expect(await ratings.$readRatings()).toEqual([]);
	});

	it('reads back a rating it saved', async () => {
		const ratings = await openFreshBrowser();
		await ratings.$updateRating('gimlet', 'like');

		expect(await ratings.$readRatings()).toEqual([
			{
				cocktailId: 'gimlet',
				rating: 'like',
			},
		]);
	});

	it('a new rating replaces the cocktail’s old one', async () => {
		const ratings = await openFreshBrowser();
		await ratings.$updateRating('gimlet', 'like');
		await ratings.$updateRating('gimlet', 'dislike');

		expect(await ratings.$readRatings()).toEqual([
			{
				cocktailId: 'gimlet',
				rating: 'dislike',
			},
		]);
	});

	it('keeps the ratings across a reload', async () => {
		const before = await openFreshBrowser();
		await before.$updateRating('gimlet', 'like');
		const after = await reload();

		expect(await after.$readRatings()).toEqual([
			{
				cocktailId: 'gimlet',
				rating: 'like',
			},
		]);
	});

	it('deleting one rating keeps the others', async () => {
		const ratings = await openFreshBrowser();
		await ratings.$updateRating('gimlet', 'like');
		await ratings.$updateRating('negroni', 'dislike');
		await ratings.$deleteRating('gimlet');

		expect(await ratings.$readRatings()).toEqual([
			{
				cocktailId: 'negroni',
				rating: 'dislike',
			},
		]);
	});

	describe('in a browser that saved a shelf before ratings existed', () => {
		it('saves a rating', async () => {
			const ratings = await openBrowserWithOnlyAShelf();
			await ratings.$updateRating('gimlet', 'like');

			expect(await ratings.$readRatings()).toEqual([
				{
					cocktailId: 'gimlet',
					rating: 'like',
				},
			]);
		});

		it('keeps the shelf', async () => {
			const ratings = await openBrowserWithOnlyAShelf();
			await ratings.$updateRating('gimlet', 'like');
			// Imported after the rating repository, so both share one connection, as in the app.
			const shelf = await import('#lib/data/repository/shelf-repository.ts');

			expect(await shelf.$readShelf()).toEqual(['gin']);
		});
	});
});
