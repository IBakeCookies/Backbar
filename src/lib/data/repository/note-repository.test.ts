/* A user's notes stay theirs, saved in IndexedDB in their browser. A browser
   that saved a bar before notes existed starts saving notes and keeps its
   ratings. */

import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';

async function openFreshBrowser() {
	globalThis.indexedDB = new IDBFactory();

	return reload();
}

/** A new page load: fresh modules, same browser storage. */
async function reload() {
	vi.resetModules();

	return import('#lib/data/repository/note-repository.ts');
}

/** The database as the build before notes left it: version 3, Negroni liked. */
async function openBrowserWithABar() {
	globalThis.indexedDB = new IDBFactory();

	await new Promise<void>((resolve, reject) => {
		const request = indexedDB.open('backbar', 3);

		request.onerror = () => reject(request.error);

		request.onupgradeneeded = () => {
			request.result.createObjectStore('shelf');

			request.result.createObjectStore('rating', {
				keyPath: 'cocktailId',
			});

			request.result.createObjectStore('own-cocktail', {
				keyPath: 'id',
			});
		};

		request.onsuccess = () => {
			const transaction = request.result.transaction('rating', 'readwrite');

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

describe('note-repository', () => {
	it('reads no notes on first run', async () => {
		const notes = await openFreshBrowser();

		expect(await notes.$readNotes()).toEqual([]);
	});

	it('reads back a note it saved', async () => {
		const notes = await openFreshBrowser();
		await notes.$updateNote('gimlet', 'Less sugar.');

		expect(await notes.$readNotes()).toEqual([
			{
				cocktailId: 'gimlet',
				note: 'Less sugar.',
			},
		]);
	});

	it('a new note replaces the cocktail’s old one', async () => {
		const notes = await openFreshBrowser();
		await notes.$updateNote('gimlet', 'Less sugar.');
		await notes.$updateNote('gimlet', 'Less sugar. Plymouth works better.');

		expect(await notes.$readNotes()).toEqual([
			{
				cocktailId: 'gimlet',
				note: 'Less sugar. Plymouth works better.',
			},
		]);
	});

	it('deleting one note keeps the others', async () => {
		const notes = await openFreshBrowser();
		await notes.$updateNote('gimlet', 'Less sugar.');
		await notes.$updateNote('negroni', 'Too bitter.');
		await notes.$deleteNote('gimlet');

		expect(await notes.$readNotes()).toEqual([
			{
				cocktailId: 'negroni',
				note: 'Too bitter.',
			},
		]);
	});

	describe('in a browser that saved a bar before notes existed', () => {
		it('saves a note', async () => {
			const notes = await openBrowserWithABar();
			await notes.$updateNote('gimlet', 'Less sugar.');

			expect(await notes.$readNotes()).toEqual([
				{
					cocktailId: 'gimlet',
					note: 'Less sugar.',
				},
			]);
		});

		it('keeps the ratings', async () => {
			const notes = await openBrowserWithABar();
			await notes.$updateNote('gimlet', 'Less sugar.');
			// Imported after the note repository, so both share one connection, as in the app.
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
