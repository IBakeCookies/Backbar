/* The cocktails a user adds stay theirs: saved in IndexedDB in their browser,
   they are still there after a reload. A browser that saved a shelf and
   ratings before own cocktails existed starts saving them and keeps its bar. */

import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';

const ML = {
	en: 'ml',
	de: 'ml',
};

const BACKBAR_SOUR = {
	id: '0b5a4c1e-6f0e-4f43-9a52-2f1d8c7e3b10',
	name: 'Backbar Sour',
	method: {
		en: 'Shake',
		de: 'Shaken',
	},
	instructions: 'Shake hard with ice and strain into a coupe.',
	lines: [
		{
			ingredientId: 'gin',
			amount: 60,
			unit: ML,
			isOptional: false,
		},
	],
};

const SPARE_ROOM_FIZZ = {
	id: 'b1c9e0a2-0d4b-4b55-8f0c-6a7e2d9f4c21',
	name: 'Spare Room Fizz',
	method: {
		en: 'Build',
		de: 'Bauen',
	},
	instructions: 'Build over ice.',
	lines: [
		{
			ingredientId: 'tonic',
			amount: 100,
			unit: ML,
			isOptional: false,
		},
	],
};

async function openFreshBrowser() {
	globalThis.indexedDB = new IDBFactory();

	return reload();
}

/** A new page load: fresh modules, same browser storage. */
async function reload() {
	vi.resetModules();

	return import('#lib/data/repository/own-cocktail-repository.ts');
}

/** The database as the build before own cocktails left it: version 2, Gin on the shelf, Negroni liked. */
async function openBrowserWithABar() {
	globalThis.indexedDB = new IDBFactory();

	await new Promise<void>((resolve, reject) => {
		const request = indexedDB.open('backbar', 2);

		request.onerror = () => reject(request.error);

		request.onupgradeneeded = () => {
			request.result.createObjectStore('shelf');

			request.result.createObjectStore('rating', {
				keyPath: 'cocktailId',
			});
		};

		request.onsuccess = () => {
			const transaction = request.result.transaction(['shelf', 'rating'], 'readwrite');

			transaction.objectStore('shelf').put('gin', 'gin');

			transaction.objectStore('rating').put({
				cocktailId: 'negroni',
				rating: 'like',
			});

			transaction.onerror = () => reject(transaction.error);

			transaction.oncomplete = () => {
				request.result.close();
				resolve();
			};
		};
	});

	return reload();
}

describe('own-cocktail-repository', () => {
	it('reads no cocktails on first run', async () => {
		const ownCocktails = await openFreshBrowser();

		expect(await ownCocktails.$readOwnCocktails()).toEqual([]);
	});

	it('reads back a cocktail it saved', async () => {
		const ownCocktails = await openFreshBrowser();
		await ownCocktails.$updateOwnCocktail(BACKBAR_SOUR);

		expect(await ownCocktails.$readOwnCocktails()).toEqual([BACKBAR_SOUR]);
	});

	it('keeps the cocktails across a reload', async () => {
		const before = await openFreshBrowser();
		await before.$updateOwnCocktail(BACKBAR_SOUR);
		const after = await reload();

		expect(await after.$readOwnCocktails()).toEqual([BACKBAR_SOUR]);
	});

	it('deleting one cocktail keeps the others', async () => {
		const ownCocktails = await openFreshBrowser();
		await ownCocktails.$updateOwnCocktail(BACKBAR_SOUR);
		await ownCocktails.$updateOwnCocktail(SPARE_ROOM_FIZZ);
		await ownCocktails.$deleteOwnCocktail(BACKBAR_SOUR.id);

		expect(await ownCocktails.$readOwnCocktails()).toEqual([SPARE_ROOM_FIZZ]);
	});

	describe('in a browser that saved a bar before own cocktails existed', () => {
		it('saves a cocktail', async () => {
			const ownCocktails = await openBrowserWithABar();
			await ownCocktails.$updateOwnCocktail(BACKBAR_SOUR);

			expect(await ownCocktails.$readOwnCocktails()).toEqual([BACKBAR_SOUR]);
		});

		it('keeps the shelf', async () => {
			const ownCocktails = await openBrowserWithABar();
			await ownCocktails.$updateOwnCocktail(BACKBAR_SOUR);
			// Imported after the own-cocktail repository, so both share one connection, as in the app.
			const shelf = await import('#lib/data/repository/shelf-repository.ts');

			expect(await shelf.$readShelf()).toEqual(['gin']);
		});

		it('keeps the ratings', async () => {
			const ownCocktails = await openBrowserWithABar();
			await ownCocktails.$updateOwnCocktail(BACKBAR_SOUR);
			const ratings = await import('#lib/data/repository/rating-repository.ts');

			expect(await ratings.$readRatings()).toEqual([
				{
					cocktailId: 'negroni',
					rating: 'like',
				},
			]);
		});
	});
});
