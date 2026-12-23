/* The bottles a user marked as running low stay marked, saved in IndexedDB in
   their browser. A browser that saved a bar before the marks existed starts
   saving them and keeps what it logged. Brief: e2e/running-low.e2e.ts. */

import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';

async function openFreshBrowser() {
	globalThis.indexedDB = new IDBFactory();

	return reload();
}

/** A new page load: fresh modules, same browser storage. */
async function reload() {
	vi.resetModules();

	return import('#lib/data/repository/running-low-repository.ts');
}

const NEGRONI_MADE = {
	id: 'a1',
	cocktailId: 'negroni',
	madeAt: 1_796_900_000_000,
};

/** The database as the build before the marks left it: version 7, Negroni made once. */
async function openBrowserWithABar() {
	globalThis.indexedDB = new IDBFactory();

	await new Promise<void>((resolve, reject) => {
		const request = indexedDB.open('backbar', 7);

		request.onerror = () => reject(request.error);

		request.onupgradeneeded = () => {
			request.result.createObjectStore('shelf');
			request.result.createObjectStore('exported-bar');

			for (const name of ['rating', 'note', 'party']) {
				request.result.createObjectStore(name, {
					keyPath: 'cocktailId',
				});
			}

			for (const name of ['own-cocktail', 'made']) {
				request.result.createObjectStore(name, {
					keyPath: 'id',
				});
			}
		};

		request.onsuccess = () => {
			const transaction = request.result.transaction('made', 'readwrite');

			transaction.objectStore('made').put(NEGRONI_MADE);
			transaction.onerror = () => reject(transaction.error);

			transaction.oncomplete = () => {
				request.result.close();
				resolve();
			};
		};
	});

	return reload();
}

describe('running-low-repository', () => {
	it('reads no marks on first run', async () => {
		const runningLow = await openFreshBrowser();

		expect(await runningLow.$readRunningLow()).toEqual([]);
	});

	it('reads back a mark it saved, once however often it was set', async () => {
		const runningLow = await openFreshBrowser();
		await runningLow.$updateRunningLowIngredient('gin');
		await runningLow.$updateRunningLowIngredient('gin');

		expect(await runningLow.$readRunningLow()).toEqual(['gin']);
	});

	it('deleting one mark keeps the others', async () => {
		const runningLow = await openFreshBrowser();
		await runningLow.$updateRunningLowIngredient('gin');
		await runningLow.$updateRunningLowIngredient('campari');
		await runningLow.$deleteRunningLowIngredient('gin');

		expect(await runningLow.$readRunningLow()).toEqual(['campari']);
	});

	it('in a browser that saved a bar before the marks existed, saves a mark and keeps the log', async () => {
		const runningLow = await openBrowserWithABar();
		await runningLow.$updateRunningLowIngredient('gin');
		// Imported after the marks' repository, so both share one connection, as in the app.
		const log = await import('#lib/data/repository/made-repository.ts');

		expect(await runningLow.$readRunningLow()).toEqual(['gin']);
		expect(await log.$readMadeLog()).toEqual([NEGRONI_MADE]);
	});
});
