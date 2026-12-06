/**
 * Read-all and replace-all access to the `shelf` object store.
 *
 * Returned as-is (`unknown`): `resolveShelf` (`business/model/shelf.ts`)
 * validates every read against the catalogue.
 */

import { SHELF_STORE, withStore } from '#lib/data/storage/indexed-db.ts';

export function $readShelf(): Promise<unknown> {
	return withStore(SHELF_STORE, 'readonly', (store) => store.getAllKeys());
}

/** Replaces the whole shelf in one transaction, so a failed save keeps the old one. */
export async function $updateShelf(ingredientIds: string[]): Promise<void> {
	await withStore(SHELF_STORE, 'readwrite', (store) => {
		store.clear();

		for (const ingredientId of ingredientIds) store.put(ingredientId, ingredientId);
	});
}
