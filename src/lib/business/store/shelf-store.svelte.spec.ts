/* The shelf store over the real catalogue and the browser's own IndexedDB:
   what its lists count, and what it saves when storage works, refuses, or
   fails a write. */

import type { ShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Harness from '#lib/business/store/shelf-store.test-harness.svelte';

const originalOpen = IDBFactory.prototype.open;
const originalTransaction = IDBDatabase.prototype.transaction;

function deleteDatabase() {
	return new Promise<void>((resolve, reject) => {
		const request = indexedDB.deleteDatabase('backbar');

		request.onsuccess = () => resolve();
		request.onerror = () => reject(request.error);
	});
}

function readSaved(storeName: string, read: 'getAll' | 'getAllKeys') {
	return new Promise<unknown[]>((resolve, reject) => {
		const request = indexedDB.open('backbar');

		request.onerror = () => reject(request.error);

		request.onsuccess = () => {
			const database = request.result;

			if (!database.objectStoreNames.contains(storeName)) {
				database.close();
				resolve([]);

				return;
			}

			const records = database.transaction(storeName).objectStore(storeName)[read]();

			records.onsuccess = () => {
				database.close();
				resolve(records.result);
			};
		};
	});
}

async function mount() {
	const reportStorageError = vi.fn();
	let store!: ShelfStore;

	render(Harness, {
		reportStorageError,
		onstore: (created: ShelfStore) => (store = created),
	});

	await expect
		.poll(() => store.isLoaded, {
			timeout: 10_000,
		})
		.toBe(true);

	return {
		store,
		reportStorageError,
	};
}

/** Lets fire-and-forget writes settle before asserting on them. */
function settle() {
	return new Promise((resolve) => setTimeout(resolve, 200));
}

beforeEach(deleteDatabase);

afterEach(() => {
	IDBFactory.prototype.open = originalOpen;
	IDBDatabase.prototype.transaction = originalTransaction;
});

describe('before the catalogue has loaded', () => {
	it('answers with empty lists and no match', () => {
		let store!: ShelfStore;

		render(Harness, {
			reportStorageError: vi.fn(),
			onstore: (created: ShelfStore) => (store = created),
		});

		expect(store.isLoaded).toBe(false);
		expect(store.ibaGroups).toEqual([]);
		expect(store.partyPlan.picks).toEqual([]);
		expect(store.stats.likedCocktails).toEqual([]);
		expect(store.matchCocktail('negroni')).toBeUndefined();
	});
});

describe('filterBuckets', () => {
	it('counts each list against the same list unfiltered', async () => {
		const { store } = await mount();

		for (const id of ['gin', 'lime-juice', 'simple-syrup']) store.add(id);

		const empty = {
			withIds: [],
			withoutIds: [],
			strengths: [],
			tastes: [],
		};

		const all = store.filterBuckets(empty);

		const filtered = store.filterBuckets({
			...empty,
			withIds: ['gin'],
		});

		expect(filtered.ready.totalCount).toBe(all.ready.matches.length);
		expect(filtered.away.map((list) => list.missingCount)).toEqual([1, 2, 3, 4]);

		filtered.away.forEach((list, index) => {
			expect(list.totalCount).toBe(all.away[index].matches.length);
		});

		expect(filtered.away[0].matches.length).toBeLessThan(filtered.away[0].totalCount);
	});
});

/** Polls until the fire-and-forget writes have landed. */
function expectSaved(storeName: string, read: 'getAll' | 'getAllKeys') {
	return expect.poll(() => readSaved(storeName, read));
}

/** An own cocktail of gin, in the catalogue's most used method and unit. */
function enterOwnCocktail(store: ShelfStore, name: string) {
	return {
		name,
		method: store.methods[0],
		instructions: 'Shake.',
		lines: [
			{
				ingredientId: 'gin',
				amount: 60,
				unit: store.units[0],
				isOptional: false,
			},
		],
	};
}

function createBarFile(shelf: string[]) {
	return new File(
		[
			JSON.stringify({
				app: 'backbar',
				version: 3,
				shelf,
				ratings: [],
				cocktails: [],
				notes: [],
			}),
		],
		'bar.json',
	);
}

describe('bottleCount', () => {
	it('leaves out a bottle /shelf gives no box, once no recipe uses it', async () => {
		const { store } = await mount();
		const entered = enterOwnCocktail(store, 'Spec Sour');

		// No catalogue recipe uses Midori.
		const id = store.addOwnCocktail({
			...entered,
			lines: [
				{
					...entered.lines[0],
					ingredientId: 'midori',
				},
			],
		});

		store.add('gin');
		store.add('midori');
		expect(store.bottleCount).toBe(2);

		store.deleteOwnCocktail(id);

		expect(store.bottleCount).toBe(1);
	});
});

describe('saving', () => {
	it('saves ticks and ratings', async () => {
		const { store, reportStorageError } = await mount();

		store.add('gin');
		store.toggleRating('gimlet', 'like');

		await expectSaved('shelf', 'getAllKeys').toEqual(['gin']);
		await expectSaved('rating', 'getAll').toHaveLength(1);
		expect(reportStorageError).not.toHaveBeenCalled();
	});

	it('deletes an own cocktail and its rating with it', async () => {
		const { store } = await mount();
		const id = store.addOwnCocktail(enterOwnCocktail(store, 'Spec Sour'));

		store.toggleRating(id, 'like');
		await expectSaved('own-cocktail', 'getAllKeys').toEqual([id]);
		await expectSaved('rating', 'getAll').toHaveLength(1);

		store.deleteOwnCocktail(id);

		expect(store.getRating(id)).toBeUndefined();
		await expectSaved('own-cocktail', 'getAllKeys').toEqual([]);
		await expectSaved('rating', 'getAll').toEqual([]);
	});

	it('reads back a note on an own cocktail on the next load', async () => {
		const { store: earlier } = await mount();
		const id = earlier.addOwnCocktail(enterOwnCocktail(earlier, 'Spec Sour'));

		earlier.setNote(id, 'Less sugar.');
		await expectSaved('own-cocktail', 'getAllKeys').toEqual([id]);
		await expectSaved('note', 'getAll').toHaveLength(1);

		const { store } = await mount();

		expect(store.getNote(id)).toBe('Less sugar.');
	});

	it('deletes an own cocktail and its note with it', async () => {
		const { store } = await mount();
		const id = store.addOwnCocktail(enterOwnCocktail(store, 'Spec Sour'));

		store.setNote(id, 'Less sugar.');
		await expectSaved('own-cocktail', 'getAllKeys').toEqual([id]);
		await expectSaved('note', 'getAll').toHaveLength(1);

		store.deleteOwnCocktail(id);

		expect(store.getNote(id)).toBeUndefined();
		await expectSaved('note', 'getAll').toEqual([]);
	});

	it('saves an imported bar in place of the old one', async () => {
		const { store } = await mount();

		store.add('lime-juice');
		await expectSaved('shelf', 'getAllKeys').toEqual(['lime-juice']);

		expect(await store.importBar(createBarFile(['gin']))).toBe(true);
		expect(store.has('lime-juice')).toBe(false);
		await expectSaved('shelf', 'getAllKeys').toEqual(['gin']);
	});
});

describe('storage that refuses', () => {
	it('notifies once and saves nothing for the visit', async () => {
		IDBFactory.prototype.open = () => {
			throw new DOMException('Storage is blocked', 'SecurityError');
		};

		const { store, reportStorageError } = await mount();

		expect(reportStorageError).toHaveBeenCalledOnce();

		// Storage comes back mid-visit: still nothing is written, as the notice said.
		IDBFactory.prototype.open = originalOpen;
		store.add('gin');
		store.toggleRating('gimlet', 'like');
		await settle();

		expect(store.has('gin')).toBe(true);
		expect(reportStorageError).toHaveBeenCalledOnce();
		expect(await readSaved('shelf', 'getAllKeys')).toEqual([]);
	});

	it('leaves the saved bar untouched by every change after a failed read', async () => {
		const { store: earlier } = await mount();
		const savedId = earlier.addOwnCocktail(enterOwnCocktail(earlier, 'Saved Sour'));

		earlier.add('gin');
		earlier.toggleRating(savedId, 'like');
		await expectSaved('shelf', 'getAllKeys').toEqual(['gin']);
		await expectSaved('own-cocktail', 'getAllKeys').toEqual([savedId]);
		await expectSaved('rating', 'getAll').toHaveLength(1);

		// Every read fails; the writes that follow would succeed if they were made.
		IDBDatabase.prototype.transaction = function (
			this: IDBDatabase,
			...args: Parameters<IDBDatabase['transaction']>
		) {
			if (args[1] === 'readonly') throw new DOMException('Storage is blocked', 'SecurityError');

			return originalTransaction.apply(this, args);
		};

		const { store, reportStorageError } = await mount();

		IDBDatabase.prototype.transaction = originalTransaction;
		expect(reportStorageError).toHaveBeenCalledOnce();

		store.remove('gin');
		store.toggleRating('gimlet', 'dislike');
		store.addOwnCocktail(enterOwnCocktail(store, 'Unsaved Sour'));
		store.deleteOwnCocktail(savedId);
		expect(await store.importBar(createBarFile(['lime-juice']))).toBe(true);
		await settle();

		expect(await readSaved('shelf', 'getAllKeys')).toEqual(['gin']);
		expect(await readSaved('own-cocktail', 'getAllKeys')).toEqual([savedId]);

		expect(await readSaved('rating', 'getAll')).toEqual([
			{
				cocktailId: savedId,
				rating: 'like',
			},
		]);
	});
});

describe('a write that fails', () => {
	it('notifies once, however many writes fail', async () => {
		const { store, reportStorageError } = await mount();

		IDBDatabase.prototype.transaction = function (
			this: IDBDatabase,
			...args: Parameters<IDBDatabase['transaction']>
		) {
			if (args[1] === 'readwrite') throw new DOMException('Quota exceeded', 'QuotaExceededError');

			return originalTransaction.apply(this, args);
		};

		store.add('gin');
		store.add('lime-juice');
		store.toggleRating('gimlet', 'like');
		await settle();

		expect(reportStorageError).toHaveBeenCalledOnce();
		// A failed write still leaves the visit's tick.
		expect(store.has('gin')).toBe(true);
	});
});

/** What another tab's newer build does to the database: a version this build does not know. */
function upgradeDatabase() {
	return new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDB.open('backbar', 99);

		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

/** Keeps every save to this object store waiting until the returned function is called. */
function holdStore(database: IDBDatabase, storeName: string) {
	const store = database.transaction(storeName, 'readwrite').objectStore(storeName);
	let isHeld = true;

	const keepOpen = () => {
		if (isHeld) store.count().onsuccess = keepOpen;
	};

	keepOpen();

	return () => (isHeld = false);
}

describe('in a tab whose build is older than the database', () => {
	afterEach(() => {
		// Where the tab and the browser remember the reload.
		sessionStorage.clear();
		localStorage.clear();
	});

	it('is due a reload once every save of the change has landed', async () => {
		const { store } = await mount();
		const database = await upgradeDatabase();
		const release = holdStore(database, 'running-low');

		// Whatever fails: a held store blocks the next test's fresh database.
		onTestFinished(() => {
			release();
			database.close();
		});

		store.setBottle('gin', true, true);
		await expectSaved('shelf', 'getAllKeys').toEqual(['gin']);
		await settle();
		expect(store.isReloadDue).toBe(false);

		release();
		await expect.poll(() => store.isReloadDue).toBe(true);
		await expect(readSaved('running-low', 'getAllKeys')).resolves.toEqual(['gin']);
	});

	it('is due none once a save has failed, whose change only the page still holds', async () => {
		const { store, reportStorageError } = await mount();
		(await upgradeDatabase()).close();

		IDBDatabase.prototype.transaction = () => {
			throw new DOMException('Full', 'QuotaExceededError');
		};

		store.add('gin');
		await expect.poll(() => reportStorageError.mock.calls.length).toBe(1);
		IDBDatabase.prototype.transaction = originalTransaction;
		store.add('campari');
		await expectSaved('shelf', 'getAllKeys').toEqual(['campari']);
		await settle();

		expect(store.isReloadDue).toBe(false);
	});
});

// Brief: e2e/party-list.e2e.ts.
describe('party list', () => {
	it('deletes an own cocktail and its pick with it', async () => {
		const { store } = await mount();
		const id = store.addOwnCocktail(enterOwnCocktail(store, 'Spec Sour'));

		store.addPartyPick(id);
		await expectSaved('own-cocktail', 'getAllKeys').toEqual([id]);
		await expectSaved('party', 'getAllKeys').toEqual([id]);

		store.deleteOwnCocktail(id);

		expect(store.hasPartyPick(id)).toBe(false);
		await expectSaved('party', 'getAllKeys').toEqual([]);
	});

	it('imports a pick of an own cocktail from the same file', async () => {
		const { store } = await mount();
		const id = '0b5a4c1e-6f0e-4f43-9a52-2f1d8c7e3b10';

		const file = new File(
			[
				JSON.stringify({
					app: 'backbar',
					version: 4,
					shelf: [],
					ratings: [],
					cocktails: [
						{
							id,
							...enterOwnCocktail(store, 'Backbar Sour'),
						},
					],
					notes: [],
					party: [
						{
							cocktailId: id,
							servings: 2,
						},
					],
				}),
			],
			'bar.json',
		);

		expect(await store.importBar(file)).toBe(true);

		expect(
			store.partyPlan.picks.map(({ cocktail, servings }) => [cocktail.name, servings]),
		).toEqual([['Backbar Sour', 2]]);
	});

	it('leaves the saved party list untouched after a failed read', async () => {
		const { store: earlier } = await mount();

		earlier.addPartyPick('gimlet');
		await expectSaved('party', 'getAllKeys').toEqual(['gimlet']);

		IDBDatabase.prototype.transaction = function (
			this: IDBDatabase,
			...args: Parameters<IDBDatabase['transaction']>
		) {
			if (args[1] === 'readonly') throw new DOMException('Storage is blocked', 'SecurityError');

			return originalTransaction.apply(this, args);
		};

		const { store } = await mount();

		IDBDatabase.prototype.transaction = originalTransaction;
		store.addPartyPick('negroni');
		await settle();

		expect(await readSaved('party', 'getAll')).toEqual([
			{
				cocktailId: 'gimlet',
				servings: 1,
			},
		]);
	});
});

// Brief: e2e/made-it-log.e2e.ts.
describe('made log', () => {
	it('deletes an own cocktail and its log with it', async () => {
		const { store } = await mount();
		const id = store.addOwnCocktail(enterOwnCocktail(store, 'Spec Sour'));

		store.markMade(id);
		store.markMade(id);
		await expectSaved('made', 'getAll').toHaveLength(2);

		store.deleteOwnCocktail(id);

		expect(store.getMade(id)).toBeUndefined();
		await expectSaved('made', 'getAll').toEqual([]);
	});

	it('imports the log of an own cocktail from the same file', async () => {
		const { store } = await mount();
		const id = '0b5a4c1e6f0e4f439a522f1d8c7e3b10';

		const file = new File(
			[
				JSON.stringify({
					app: 'backbar',
					version: 5,
					shelf: [],
					ratings: [],
					cocktails: [
						{
							id,
							...enterOwnCocktail(store, 'Backbar Sour'),
						},
					],
					notes: [],
					party: [],
					made: [
						{
							id: 'a1',
							cocktailId: id,
							madeAt: 1_796_900_000_000,
						},
					],
				}),
			],
			'bar.json',
		);

		expect(await store.importBar(file)).toBe(true);

		expect(store.getMade(id)).toEqual({
			count: 1,
			lastMadeAt: 1_796_900_000_000,
		});
	});

	it('leaves the saved log untouched after a failed read', async () => {
		const { store: earlier } = await mount();

		earlier.markMade('gimlet');
		await expectSaved('made', 'getAll').toHaveLength(1);

		IDBDatabase.prototype.transaction = function (
			this: IDBDatabase,
			...args: Parameters<IDBDatabase['transaction']>
		) {
			if (args[1] === 'readonly') throw new DOMException('Storage is blocked', 'SecurityError');

			return originalTransaction.apply(this, args);
		};

		const { store } = await mount();

		IDBDatabase.prototype.transaction = originalTransaction;
		store.markMade('negroni');
		await settle();

		expect(
			(await readSaved('made', 'getAll')).map(
				(entry) => (entry as { cocktailId: string }).cocktailId,
			),
		).toEqual(['gimlet']);
	});
});

// Brief: e2e/running-low.e2e.ts.
describe('running low', () => {
	it('leaves the saved marks untouched after a failed read', async () => {
		const { store: earlier } = await mount();

		earlier.add('gin');
		earlier.toggleRunningLow('gin');
		await expectSaved('running-low', 'getAllKeys').toEqual(['gin']);

		IDBDatabase.prototype.transaction = function (
			this: IDBDatabase,
			...args: Parameters<IDBDatabase['transaction']>
		) {
			if (args[1] === 'readonly') throw new DOMException('Storage is blocked', 'SecurityError');

			return originalTransaction.apply(this, args);
		};

		const { store } = await mount();

		IDBDatabase.prototype.transaction = originalTransaction;
		store.add('campari');
		store.toggleRunningLow('campari');
		await settle();

		expect(await readSaved('running-low', 'getAllKeys')).toEqual(['gin']);
	});
});
