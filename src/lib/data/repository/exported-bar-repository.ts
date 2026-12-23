/**
 * The `exported-bar` object store's one record: the bar as last exported or
 * imported, which the export reminder counts changes from. `$importBar`
 * (`repository/bar-repository.ts`) writes it with the bar it imports.
 *
 * Returned as-is (`unknown`, undefined when never exported): `ShelfStore`
 * validates every read through the resolvers the bar's own reads take.
 */

import type { MadeEntry } from '#lib/data/type/made-entry.ts';
import type { OwnCocktail } from '#lib/data/type/own-cocktail.ts';
import type { Rating } from '#lib/data/type/rating.ts';
import {
	EXPORTED_BAR_KEY,
	EXPORTED_BAR_STORE,
	putExportedBar,
	withStore,
} from '#lib/data/storage/indexed-db.ts';

export function $readExportedBar(): Promise<unknown> {
	return withStore(EXPORTED_BAR_STORE, 'readonly', (store) => store.get(EXPORTED_BAR_KEY));
}

/** An upsert: the bar exported now replaces the one exported before. */
export async function $updateExportedBar(
	shelf: readonly string[],
	ratings: ReadonlyMap<string, Rating>,
	ownCocktails: readonly OwnCocktail[],
	notes: ReadonlyMap<string, string>,
	party: ReadonlyMap<string, number>,
	madeLog: readonly MadeEntry[],
	runningLow: readonly string[],
): Promise<void> {
	await withStore(EXPORTED_BAR_STORE, 'readwrite', (store) =>
		putExportedBar(store, shelf, ratings, ownCocktails, notes, party, madeLog, runningLow),
	);
}
