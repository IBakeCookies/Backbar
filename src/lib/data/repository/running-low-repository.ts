/**
 * Read-all and per-ingredient access to the `running-low` object store. A write
 * touches only its own key, so two tabs never undo each other's marks.
 *
 * Returned as-is (`unknown`): `resolveShelf` (`business/model/shelf.ts`)
 * validates every read against the catalogue.
 */

import { putIngredientId, RUNNING_LOW_STORE, withStore } from '#lib/data/storage/indexed-db.ts';

export function $readRunningLow(): Promise<unknown> {
	return withStore(RUNNING_LOW_STORE, 'readonly', (store) => store.getAllKeys());
}

/** An upsert: an ingredient already marked stays marked once. */
export async function $updateRunningLowIngredient(ingredientId: string): Promise<void> {
	await withStore(RUNNING_LOW_STORE, 'readwrite', (store) => putIngredientId(store, ingredientId));
}

export async function $deleteRunningLowIngredient(ingredientId: string): Promise<void> {
	await withStore(RUNNING_LOW_STORE, 'readwrite', (store) => store.delete(ingredientId));
}
