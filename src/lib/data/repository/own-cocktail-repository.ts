/**
 * Read-all and per-cocktail access to the `own-cocktail` object store. A write
 * touches only its own cocktail's record, so two tabs never undo each other's.
 *
 * Returned as-is (`unknown`): `resolveOwnCocktails` (`business/model/own-cocktail.ts`)
 * validates every read against the catalogue.
 */

import type { OwnCocktail } from '#lib/data/type/own-cocktail.ts';
import { OWN_COCKTAIL_STORE, putOwnCocktail, withStore } from '#lib/data/storage/indexed-db.ts';

export function $readOwnCocktails(): Promise<unknown> {
	return withStore(OWN_COCKTAIL_STORE, 'readonly', (store) => store.getAll());
}

/** An upsert: a cocktail saved again replaces its old record. */
export async function $updateOwnCocktail(ownCocktail: OwnCocktail): Promise<void> {
	await withStore(OWN_COCKTAIL_STORE, 'readwrite', (store) => putOwnCocktail(store, ownCocktail));
}

export async function $deleteOwnCocktail(cocktailId: string): Promise<void> {
	await withStore(OWN_COCKTAIL_STORE, 'readwrite', (store) => store.delete(cocktailId));
}
