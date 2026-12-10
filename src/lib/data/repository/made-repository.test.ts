/* The "I made it" log stays the user's, saved in IndexedDB in their browser,
   one entry per press. A browser that saved a bar before the log existed
   starts saving entries and keeps its party list. Brief:
   e2e/made-it-log.e2e.ts. */

import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';

async function openFreshBrowser() {
	globalThis.indexedDB = new IDBFactory();

	return reload();
}

/** A new page load: fresh modules, same browser storage. */
async function reload() {
	vi.resetModules();

	return import('#lib/data/repository/made-repository.ts');
}

/** The database as the build before the log left it: version 5, Negroni on the party list for two. */
async function openBrowserWithABar() {
	globalThis.indexedDB = new IDBFactory();

	await new Promise<void>((resolve, reject) => {
		const request = indexedDB.open('backbar', 5);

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

			request.result.createObjectStore('party', {
				keyPath: 'cocktailId',
			});
		};

		request.onsuccess = () => {
			const transaction = request.result.transaction('party', 'readwrite');

			transaction.objectStore('party').put({
				cocktailId: 'negroni',
				servings: 2,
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

function entry(id: string, cocktailId: string, madeAt: number) {
	return {
		id,
		cocktailId,
		madeAt,
	};
}

const GIMLET_THURSDAY = entry('a1', 'gimlet', 1_796_900_000_000);
const GIMLET_FRIDAY = entry('a2', 'gimlet', 1_796_986_400_000);

describe('made-repository', () => {
	it('reads no entries on first run', async () => {
		const log = await openFreshBrowser();

		expect(await log.$readMadeLog()).toEqual([]);
	});

	it('reads back an entry it saved', async () => {
		const log = await openFreshBrowser();
		await log.$createMadeEntry(GIMLET_THURSDAY);

		expect(await log.$readMadeLog()).toEqual([GIMLET_THURSDAY]);
	});

	it('keeps every entry of a cocktail made twice', async () => {
		const log = await openFreshBrowser();
		await log.$createMadeEntry(GIMLET_THURSDAY);
		await log.$createMadeEntry(GIMLET_FRIDAY);

		expect(await log.$readMadeLog()).toEqual([GIMLET_THURSDAY, GIMLET_FRIDAY]);
	});

	it('deleting one entry keeps the others', async () => {
		const log = await openFreshBrowser();
		await log.$createMadeEntry(GIMLET_THURSDAY);
		await log.$createMadeEntry(GIMLET_FRIDAY);
		await log.$deleteMadeEntry('a2');

		expect(await log.$readMadeLog()).toEqual([GIMLET_THURSDAY]);
	});

	describe('in a browser that saved a bar before the log existed', () => {
		it('saves an entry', async () => {
			const log = await openBrowserWithABar();
			await log.$createMadeEntry(GIMLET_THURSDAY);

			expect(await log.$readMadeLog()).toEqual([GIMLET_THURSDAY]);
		});

		it('keeps the party list', async () => {
			const log = await openBrowserWithABar();
			await log.$createMadeEntry(GIMLET_THURSDAY);
			// Imported after the made repository, so both share one connection, as in the app.
			const party = await import('#lib/data/repository/party-repository.ts');

			expect(await party.$readParty()).toEqual([
				{
					cocktailId: 'negroni',
					servings: 2,
				},
			]);
		});
	});
});
