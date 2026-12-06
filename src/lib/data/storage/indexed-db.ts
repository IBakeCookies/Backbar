/**
 * IndexedDB connection for Backbar — one lazily-opened, cached database handle.
 *
 * Object stores:
 * - shelf: the ingredient ids the user has ticked, each its own key
 */

const DATABASE_NAME = 'backbar';
const DATABASE_VERSION = 1;

export const SHELF_STORE = 'shelf';

let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
	if (databasePromise) return databasePromise;

	const promise = new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

		// Guarded on the cache still holding THIS connection: a superseded handle's
		// late close must not evict its replacement and leave that one unreachable.
		const invalidate = () => {
			if (databasePromise === promise) databasePromise = null;
		};

		request.onupgradeneeded = () => {
			const database = request.result;

			if (!database.objectStoreNames.contains(SHELF_STORE)) {
				database.createObjectStore(SHELF_STORE);
			}
		};

		request.onsuccess = () => {
			const database = request.result;

			// Another tab is upgrading the schema: release our handle so its
			// upgrade proceeds, and reopen lazily on next access.
			database.onversionchange = () => {
				database.close();
				invalidate();
			};

			// Browser force-closed the connection (e.g. storage cleared).
			database.onclose = invalidate;

			resolve(database);
		};

		request.onerror = () => {
			invalidate();
			reject(request.error);
		};
	});

	databasePromise = promise;

	return promise;
}

/**
 * Resolves when the transaction COMMITS, not on request success, which fires
 * earlier and would hide a later abort (e.g. quota). Never `await` between
 * creating the transaction and queueing `work`: it goes inactive at task end.
 */
export async function withStore<T>(
	storeName: string,
	mode: IDBTransactionMode,
	work: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T> {
	const promise = openDatabase();
	const database = await promise;
	let transaction: IDBTransaction;

	try {
		transaction = database.transaction(storeName, mode);
	} catch (error) {
		// A force-closed connection throws InvalidStateError, and reopening is the
		// recovery. Evict only this dead handle, never a concurrent caller's new one.
		if (!(error instanceof DOMException) || error.name !== 'InvalidStateError') throw error;

		if (databasePromise === promise) databasePromise = null;

		transaction = (await openDatabase()).transaction(storeName, mode);
	}

	return new Promise<T>((resolve, reject) => {
		let request: IDBRequest<T> | void;

		transaction.oncomplete = () => resolve(request ? request.result : (undefined as T));
		const fail = () => reject(transaction.error ?? new Error('Transaction aborted'));
		transaction.onabort = fail;

		try {
			request = work(transaction.objectStore(storeName));
		} catch (error) {
			// A synchronous throw (DataError on a malformed record) would otherwise
			// still commit the requests queued before it.
			transaction.abort();
			reject(error);
		}
	});
}
