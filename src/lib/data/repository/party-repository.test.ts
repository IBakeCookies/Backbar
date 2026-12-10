/* A user's party list stays theirs, saved in IndexedDB in their browser. A
   browser that saved a bar before the party list existed starts saving picks
   and keeps its notes. Brief: e2e/party-list.e2e.ts. */

import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';

async function openFreshBrowser() {
	globalThis.indexedDB = new IDBFactory();

	return reload();
}

/** A new page load: fresh modules, same browser storage. */
async function reload() {
	vi.resetModules();

	return import('#lib/data/repository/party-repository.ts');
}

/** The database as the build before the party list left it: version 4, a note on Negroni. */
async function openBrowserWithABar() {
	globalThis.indexedDB = new IDBFactory();

	await new Promise<void>((resolve, reject) => {
		const request = indexedDB.open('backbar', 4);

		request.onerror = () => reject(request.error);

		request.onupgradeneeded = () => {
			request.result.createObjectStore('shelf');

			request.result.createObjectStore('rating', {
				keyPath: 'cocktailId',
			});

			request.result.createObjectStore('own-cocktail', {
				keyPath: 'id',
			});

			request.result.createObjectStore('note', {
				keyPath: 'cocktailId',
			});
		};

		request.onsuccess = () => {
			const transaction = request.result.transaction('note', 'readwrite');

			transaction.objectStore('note').put({
				cocktailId: 'negroni',
				note: 'Too bitter.',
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

function saved(cocktailId: string, servings: number) {
	return {
		cocktailId,
		servings,
	};
}

describe('party-repository', () => {
	it('reads no picks on first run', async () => {
		const party = await openFreshBrowser();

		expect(await party.$readParty()).toEqual([]);
	});

	it('reads back a pick it saved', async () => {
		const party = await openFreshBrowser();
		await party.$updatePartyPick('gimlet', 2);

		expect(await party.$readParty()).toEqual([saved('gimlet', 2)]);
	});

	it('new servings replace the pick’s old ones', async () => {
		const party = await openFreshBrowser();
		await party.$updatePartyPick('gimlet', 2);
		await party.$updatePartyPick('gimlet', 3);

		expect(await party.$readParty()).toEqual([saved('gimlet', 3)]);
	});

	it('deleting one pick keeps the others', async () => {
		const party = await openFreshBrowser();
		await party.$updatePartyPick('gimlet', 2);
		await party.$updatePartyPick('negroni', 1);
		await party.$deletePartyPick('gimlet');

		expect(await party.$readParty()).toEqual([saved('negroni', 1)]);
	});

	describe('in a browser that saved a bar before the party list existed', () => {
		it('saves a pick', async () => {
			const party = await openBrowserWithABar();
			await party.$updatePartyPick('gimlet', 2);

			expect(await party.$readParty()).toEqual([saved('gimlet', 2)]);
		});

		it('keeps the notes', async () => {
			const party = await openBrowserWithABar();
			await party.$updatePartyPick('gimlet', 2);
			// Imported after the party repository, so both share one connection, as in the app.
			const notes = await import('#lib/data/repository/note-repository.ts');

			expect(await notes.$readNotes()).toEqual([
				{
					cocktailId: 'negroni',
					note: 'Too bitter.',
				},
			]);
		});
	});
});
