/**
 * Read-all and per-cocktail access to the `party` object store. A write touches
 * only its own cocktail's pick, so two tabs never undo each other's picks.
 *
 * Returned as-is (`unknown`): `resolveParty` (`business/model/party.ts`)
 * validates every read against the catalogue.
 */

import { PARTY_STORE, putPartyPick, withStore } from '#lib/data/storage/indexed-db.ts';

export function $readParty(): Promise<unknown> {
	return withStore(PARTY_STORE, 'readonly', (store) => store.getAll());
}

/** An upsert: new servings replace the pick's old ones. */
export async function $updatePartyPick(cocktailId: string, servings: number): Promise<void> {
	await withStore(PARTY_STORE, 'readwrite', (store) => putPartyPick(store, cocktailId, servings));
}

export async function $deletePartyPick(cocktailId: string): Promise<void> {
	await withStore(PARTY_STORE, 'readwrite', (store) => store.delete(cocktailId));
}
