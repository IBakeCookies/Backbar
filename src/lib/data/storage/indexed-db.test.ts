/* A tab still running an old build, after another tab's newer build has
   upgraded the database, reloads into that newer build instead of reading
   a schema it does not know. What it was asked to save lands first, or it
   would be lost (the flow: e2e/own-cocktail.e2e.ts, "in a tab left open
   while Backbar was updated"). It reloads once: when the reload brings back
   the same build, it opens the database as it is, and a later tab is spared
   the same pointless reload. */

import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Newer than any version this build opens.
const NEWER_VERSION = 99;

// Node has none of these: two Storage implementations keep a tab's own memory
// apart from the browser's, and `reload` counts calls instead of ending the run.
function createStorage() {
	const entries = new Map<string, string>();

	return {
		getItem: (key: string) => entries.get(key) ?? null,
		setItem: (key: string, value: string) => void entries.set(key, value),
		removeItem: (key: string) => void entries.delete(key),
	};
}

/** The database as a newer build leaves it, with Gin on the shelf. */
function upgradeOnDisk(version: number): Promise<void> {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open('backbar', version);

		request.onerror = () => reject(request.error);

		request.onupgradeneeded = () => {
			const database = request.result;

			if (!database.objectStoreNames.contains('shelf')) {
				database.createObjectStore('shelf').put('gin', 'gin');
			}

			if (!database.objectStoreNames.contains('rating')) {
				database.createObjectStore('rating', {
					keyPath: 'cocktailId',
				});
			}
		};

		request.onsuccess = () => {
			request.result.close();
			resolve();
		};
	});
}

/** A page load of this build: fresh modules, same browser storage. */
async function loadPage() {
	vi.resetModules();

	return import('#lib/data/storage/indexed-db.ts');
}

/** Another tab of the same browser: its own sessionStorage, the same localStorage. */
function openTab() {
	vi.stubGlobal('sessionStorage', createStorage());

	return loadPage();
}

function readShelf(page: Awaited<ReturnType<typeof loadPage>>) {
	return page.withStore(page.SHELF_STORE, 'readonly', (store) => store.getAllKeys());
}

function saveBottle(page: Awaited<ReturnType<typeof loadPage>>, ingredientId: string) {
	return page.withStore(page.SHELF_STORE, 'readwrite', (store) =>
		store.put(ingredientId, ingredientId),
	);
}

/** Settles to 'pending' when the read has not settled by the next task. */
function settleOrPending(read: Promise<unknown>) {
	return Promise.race([read, new Promise((resolve) => setTimeout(() => resolve('pending')))]);
}

describe('indexed-db, when another tab has upgraded the database past this build', () => {
	let reload: ReturnType<typeof vi.fn>;

	beforeEach(async () => {
		globalThis.indexedDB = new IDBFactory();
		reload = vi.fn();

		vi.stubGlobal('location', {
			reload,
		});

		vi.stubGlobal('localStorage', createStorage());
		vi.stubGlobal('sessionStorage', createStorage());

		await upgradeOnDisk(NEWER_VERSION);
	});

	// Stubbed globals are process-wide: without this they outlive the file.
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('reloads the tab', async () => {
		void readShelf(await loadPage());

		await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
	});

	// Answered, the page would show what this build made of the newer schema before it goes.
	it('never answers the stale tab’s read', async () => {
		const read = readShelf(await loadPage());
		await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));

		await expect(settleOrPending(read)).resolves.toBe('pending');
	});

	it('saves what the stale tab was asked to, and leaves the reload to the page', async () => {
		const page = await loadPage();
		await saveBottle(page, 'campari');

		expect(reload).not.toHaveBeenCalled();
		expect(page.isReloadDue()).toBe(true);
		// Read by the build the reload brings.
		await expect(readShelf(await loadPage())).resolves.toEqual(['campari', 'gin']);
	});

	it('is due no second reload for a save when the first brought back the same build', async () => {
		await saveBottle(await loadPage(), 'campari');
		const reloaded = await loadPage();
		await saveBottle(reloaded, 'aperol');

		expect(reloaded.isReloadDue()).toBe(false);
		await expect(readShelf(reloaded)).resolves.toEqual(['aperol', 'campari', 'gin']);
	});

	it('reloads every stale tab, not only the first', async () => {
		void readShelf(await openTab());
		await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));

		void readShelf(await openTab());

		await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(2));
	});

	// A rollback: reloading reaches no newer build, and reloading again would loop.
	it('opens the database as it is when the reload brought back the same build', async () => {
		void readShelf(await loadPage());
		await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));

		const reloaded = await loadPage();

		await expect(readShelf(reloaded)).resolves.toEqual(['gin']);
	});

	it('spares a later tab a reload already shown to change nothing', async () => {
		void readShelf(await loadPage());
		await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
		await readShelf(await loadPage());

		await expect(readShelf(await openTab())).resolves.toEqual(['gin']);
	});

	it('reloads again when a later release upgrades the database further', async () => {
		void readShelf(await loadPage());
		await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
		await readShelf(await loadPage());

		await upgradeOnDisk(NEWER_VERSION + 1);
		void readShelf(await loadPage());

		await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(2));
	});
});

/* The browser is asked to keep the bar when it frees up space, at each save
   (the flow: e2e/bar-backup.e2e.ts, "Export reminder"). */
describe('indexed-db, keeping the bar', () => {
	let persist: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		globalThis.indexedDB = new IDBFactory();
		persist = vi.fn(() => Promise.resolve(true));

		vi.stubGlobal('navigator', {
			storage: {
				persist,
			},
		});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('asks the browser to keep the database when it saves', async () => {
		await saveBottle(await loadPage(), 'gin');

		expect(persist).toHaveBeenCalled();
	});

	// Firefox asks the user, and a visitor who only browses has nothing to keep.
	it('does not ask when it only reads', async () => {
		await readShelf(await loadPage());

		expect(persist).not.toHaveBeenCalled();
	});

	it('still saves when the browser refuses to keep it', async () => {
		persist.mockRejectedValue(new DOMException('Refused', 'NotAllowedError'));
		const page = await loadPage();
		await saveBottle(page, 'gin');

		await expect(readShelf(page)).resolves.toEqual(['gin']);
	});
});
