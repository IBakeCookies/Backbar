/**
 * Read-all and per-cocktail access to the `rating` object store. A write
 * touches only its own cocktail's record, so two tabs never undo each other's
 * ratings.
 *
 * Returned as-is (`unknown`): `resolveRatings` (`business/model/rating.ts`)
 * validates every read against the catalogue.
 */

import type { Rating } from '#lib/data/type/rating.ts';
import { putRating, RATING_STORE, withStore } from '#lib/data/storage/indexed-db.ts';

export function $readRatings(): Promise<unknown> {
	return withStore(RATING_STORE, 'readonly', (store) => store.getAll());
}

/** An upsert: a new rating replaces the cocktail's old one. */
export async function $updateRating(cocktailId: string, rating: Rating): Promise<void> {
	await withStore(RATING_STORE, 'readwrite', (store) => putRating(store, cocktailId, rating));
}

export async function $deleteRating(cocktailId: string): Promise<void> {
	await withStore(RATING_STORE, 'readwrite', (store) => store.delete(cocktailId));
}
