/**
 * IndexedDB connection for Backbar — one lazily-opened, cached database handle.
 *
 * Object stores:
 * - shelf: the ingredient ids the user has ticked, each its own key
 * - rating: one { cocktailId, rating } record per rated cocktail, keyed by cocktailId
 * - own-cocktail: one record per cocktail the user added, as entered, keyed by id
 * - note: one { cocktailId, note } record per cocktail with a note, keyed by cocktailId
 * - party: one { cocktailId, servings } record per cocktail on the party list, keyed by cocktailId
 * - made: one { id, cocktailId, madeAt } record per press of I made it, keyed by id
 * - running-low: the ingredient ids the user has marked as running low, each its own key
 * - exported-bar: the bar as last exported or imported, one record holding the seven stores' records
 */

import type { Bar } from '#lib/data/type/bar.ts';
import type { MadeEntry } from '#lib/data/type/made-entry.ts';
import type { OwnCocktail } from '#lib/data/type/own-cocktail.ts';
import type { Rating } from '#lib/data/type/rating.ts';
import { logWarning } from '#lib/logger.ts';

const DATABASE_NAME = 'backbar';
const DATABASE_VERSION = 8;
// Both keyed by the on-disk version: this tab has spent its stale-build reload
// (sessionStorage), and a reload is known to change nothing (localStorage).
const RELOAD_SPENT_KEY = 'backbar:schema-reload-spent';
const FUTILE_RELOAD_KEY = 'backbar:futile-schema-reload';

export const SHELF_STORE = 'shelf';

export const RATING_STORE = 'rating';

export const OWN_COCKTAIL_STORE = 'own-cocktail';

export const NOTE_STORE = 'note';

export const PARTY_STORE = 'party';

export const MADE_STORE = 'made';

export const RUNNING_LOW_STORE = 'running-low';

export const EXPORTED_BAR_STORE = 'exported-bar';

// The key of the exported-bar store's one record.
export const EXPORTED_BAR_KEY = 'bar';

/** For the shelf and the running-low marks, whose records are the ids alone. */
export function putIngredientId(store: IDBObjectStore, ingredientId: string) {
	return store.put(ingredientId, ingredientId);
}

// One record shape per store, which the exported-bar record's lists hold too.
function createRatingRecord(cocktailId: string, rating: Rating) {
	return {
		cocktailId,
		rating,
	};
}

function createNoteRecord(cocktailId: string, note: string) {
	return {
		cocktailId,
		note,
	};
}

function createPartyRecord(cocktailId: string, servings: number) {
	return {
		cocktailId,
		servings,
	};
}

export function putRating(store: IDBObjectStore, cocktailId: string, rating: Rating) {
	return store.put(createRatingRecord(cocktailId, rating));
}

export function putOwnCocktail(store: IDBObjectStore, ownCocktail: OwnCocktail) {
	return store.put(ownCocktail);
}

export function putNote(store: IDBObjectStore, cocktailId: string, note: string) {
	return store.put(createNoteRecord(cocktailId, note));
}

export function putPartyPick(store: IDBObjectStore, cocktailId: string, servings: number) {
	return store.put(createPartyRecord(cocktailId, servings));
}

export function putMadeEntry(store: IDBObjectStore, entry: MadeEntry) {
	return store.put(entry);
}

export function putExportedBar(store: IDBObjectStore, bar: Bar) {
	return store.put(
		{
			...bar,
			ratings: [...bar.ratings].map(([cocktailId, rating]) =>
				createRatingRecord(cocktailId, rating),
			),
			notes: [...bar.notes].map(([cocktailId, note]) => createNoteRecord(cocktailId, note)),
			party: [...bar.party].map(([cocktailId, servings]) =>
				createPartyRecord(cocktailId, servings),
			),
		},
		EXPORTED_BAR_KEY,
	);
}

let databasePromise: Promise<IDBDatabase> | null = null;
let isReloadOwed = false;

/** Whether this build opened a newer build's database to save into, and should reload into that build. The page does, once its saves have landed and it has gone where it was going: a reload overtakes both. */
export function isReloadDue(): boolean {
	return isReloadOwed;
}

function openDatabase(mode: IDBTransactionMode): Promise<IDBDatabase> {
	if (databasePromise) return databasePromise;

	// Guarded on the cache still holding THIS connection: a superseded handle's
	// late close must not evict its replacement and leave that one unreachable.
	const invalidate = () => {
		if (databasePromise === promise) databasePromise = null;
	};

	const promise: Promise<IDBDatabase> = open(DATABASE_VERSION)
		.catch((error: unknown) => {
			if (error instanceof DOMException && error.name === 'VersionError')
				return openNewerDatabase(mode);

			throw error;
		})
		.then(
			(database) => {
				// Another tab is upgrading the schema: release our handle so its
				// upgrade proceeds, and reopen lazily on next access.
				database.onversionchange = () => {
					database.close();
					invalidate();
				};

				// Browser force-closed the connection (e.g. storage cleared).
				database.onclose = invalidate;

				return database;
			},
			(error: unknown) => {
				invalidate();

				throw error;
			},
		);

	databasePromise = promise;

	return promise;
}

/** Has a reload against exactly this on-disk version already been shown futile? */
function isReloadFutile(version: number): boolean {
	try {
		return localStorage.getItem(FUTILE_RELOAD_KEY) === String(version);
	} catch (error) {
		logWarning('Failed to read the futile-reload marker', error);

		// Unknown, so leave it to the per-tab marker to bound the attempt.
		return false;
	}
}

/** Spares every other tab a reload this one has just shown pointless. */
function markReloadFutile(version: number): void {
	try {
		localStorage.setItem(FUTILE_RELOAD_KEY, String(version));
	} catch (error) {
		logWarning('Failed to record a futile stale-build reload', error);
	}
}

/**
 * Has this tab already reloaded against exactly this on-disk version? Keyed by
 * version, or a tab that reloaded for one release would sit out the next.
 * Unreadable storage counts as yes: a reload nothing can remember loops.
 */
function hasTabReloaded(version: number): boolean {
	try {
		return sessionStorage.getItem(RELOAD_SPENT_KEY) === String(version);
	} catch (error) {
		logWarning('Failed to read the stale-build reload marker', error);

		return true;
	}
}

/** False when the attempt cannot be recorded, which is the same reload loop. */
function markTabReloaded(version: number): boolean {
	try {
		sessionStorage.setItem(RELOAD_SPENT_KEY, String(version));

		return true;
	} catch (error) {
		logWarning('Failed to record a stale-build reload', error);

		return false;
	}
}

/**
 * The on-disk schema is newer than this build: another tab ran a newer build's
 * upgrade. Going on with a schema this build does not know corrupts it silently,
 * so reload into the newer build. Per tab, or a tab that comes back to the same
 * build (a rollback) reloads forever; per browser, or every stale tab repeats a
 * reload already shown to change nothing. Once reloading is shown not to help,
 * open the database as it is.
 *
 * A save goes ahead first, or the reload loses it: upgrades only add, and every
 * read is validated, so an old build's record is one the newer build can take.
 */
async function openNewerDatabase(mode: IDBTransactionMode): Promise<IDBDatabase> {
	// Unversioned: `VersionError` does not carry the on-disk version, and both markers key on it.
	const database = await open();
	const { version } = database;

	logWarning('The on-disk schema is newer than this build', undefined, {
		version,
	});

	if (isReloadFutile(version)) return database;

	if (hasTabReloaded(version)) {
		// This tab reloaded and came back to the same build: say so once, for every other tab.
		markReloadFutile(version);

		return database;
	}

	if (!markTabReloaded(version)) return database;

	if (mode === 'readwrite') {
		isReloadOwed = true;

		return database;
	}

	// A handle left open blocks the next tab's upgrade for as long as the unload takes.
	database.close();
	location.reload();

	// Never settles: `reload()` only schedules the unload, and the page would show
	// what this build made of the newer schema before it goes.
	return new Promise<never>(() => {});
}

function open(version?: number): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DATABASE_NAME, version);

		request.onerror = () => reject(request.error);

		// A tab on a build without `onversionchange` holds an old connection; the
		// open stays pending until that tab closes.
		request.onblocked = () => logWarning('A database upgrade is blocked by another open tab');

		// The lifecycle handlers belong to the cached connection, so `openDatabase` installs them.
		request.onsuccess = () => resolve(request.result);

		request.onupgradeneeded = () => {
			const database = request.result;

			if (!database.objectStoreNames.contains(SHELF_STORE)) {
				database.createObjectStore(SHELF_STORE);
			}

			if (!database.objectStoreNames.contains(RATING_STORE)) {
				database.createObjectStore(RATING_STORE, {
					keyPath: 'cocktailId',
				});
			}

			if (!database.objectStoreNames.contains(OWN_COCKTAIL_STORE)) {
				database.createObjectStore(OWN_COCKTAIL_STORE, {
					keyPath: 'id',
				});
			}

			if (!database.objectStoreNames.contains(NOTE_STORE)) {
				database.createObjectStore(NOTE_STORE, {
					keyPath: 'cocktailId',
				});
			}

			if (!database.objectStoreNames.contains(PARTY_STORE)) {
				database.createObjectStore(PARTY_STORE, {
					keyPath: 'cocktailId',
				});
			}

			if (!database.objectStoreNames.contains(MADE_STORE)) {
				database.createObjectStore(MADE_STORE, {
					keyPath: 'id',
				});
			}

			if (!database.objectStoreNames.contains(RUNNING_LOW_STORE)) {
				database.createObjectStore(RUNNING_LOW_STORE);
			}

			if (!database.objectStoreNames.contains(EXPORTED_BAR_STORE)) {
				database.createObjectStore(EXPORTED_BAR_STORE);
			}
		};
	});
}

/**
 * Asks the browser not to evict the database when it frees up space. Not awaited:
 * the save goes ahead whatever the answer, and Firefox waits on the user.
 */
function requestPersistence() {
	// `storage` is missing outside a secure context.
	navigator.storage?.persist().catch((error: unknown) => {
		logWarning('Failed to ask the browser to keep the database', error);
	});
}

/**
 * Resolves when the transaction COMMITS, not on request success, which fires
 * earlier and would hide a later abort (e.g. quota). Never `await` between
 * creating the transaction and queueing `work`: it goes inactive at task end.
 */
export async function withTransaction<T>(
	storeNames: string[],
	mode: IDBTransactionMode,
	work: (transaction: IDBTransaction) => IDBRequest<T> | void,
): Promise<T> {
	const promise = openDatabase(mode);
	const database = await promise;
	let transaction: IDBTransaction;

	try {
		transaction = database.transaction(storeNames, mode);
	} catch (error) {
		// A force-closed connection throws InvalidStateError, and reopening is the
		// recovery. Evict only this dead handle, never a concurrent caller's new one.
		if (!(error instanceof DOMException) || error.name !== 'InvalidStateError') throw error;

		if (databasePromise === promise) databasePromise = null;

		transaction = (await openDatabase(mode)).transaction(storeNames, mode);
	}

	if (mode === 'readwrite') requestPersistence();

	return new Promise<T>((resolve, reject) => {
		let request: IDBRequest<T> | void;

		transaction.oncomplete = () => resolve(request ? request.result : (undefined as T));
		const fail = () => reject(transaction.error ?? new Error('Transaction aborted'));
		transaction.onabort = fail;

		try {
			request = work(transaction);
		} catch (error) {
			// A synchronous throw (DataError on a malformed record) would otherwise
			// still commit the requests queued before it.
			transaction.abort();
			reject(error);
		}
	});
}

export function withStore<T>(
	storeName: string,
	mode: IDBTransactionMode,
	work: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T> {
	return withTransaction([storeName], mode, (transaction) =>
		work(transaction.objectStore(storeName)),
	);
}
