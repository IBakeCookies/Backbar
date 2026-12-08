/**
 * Read-all and per-ingredient access to the `shelf` object store. A write
 * touches only its own key, so two tabs never undo each other's ticks.
 *
 * Returned as-is (`unknown`): `resolveShelf` (`business/model/shelf.ts`)
 * validates every read against the catalogue.
 */

import { putShelfIngredient, SHELF_STORE, withStore } from '#lib/data/storage/indexed-db.ts';

export function $readShelf(): Promise<unknown> {
	return withStore(SHELF_STORE, 'readonly', (store) => store.getAllKeys());
}

/** An upsert: an ingredient already on the shelf stays there once. */
export async function $updateShelfIngredient(ingredientId: string): Promise<void> {
	await withStore(SHELF_STORE, 'readwrite', (store) => putShelfIngredient(store, ingredientId));
}

export async function $deleteShelfIngredient(ingredientId: string): Promise<void> {
	await withStore(SHELF_STORE, 'readwrite', (store) => store.delete(ingredientId));
}
