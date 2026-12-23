/**
 * The `exported-bar` object store's one record: the bar as last exported or
 * imported, which the export reminder counts changes from. `$importBar`
 * (`repository/bar-repository.ts`) writes it with the bar it imports.
 *
 * Returned as-is (`unknown`, undefined when never exported): `ShelfStore`
 * validates every read through the resolvers the bar's own reads take.
 */

import type { Bar } from '#lib/data/type/bar.ts';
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
export async function $updateExportedBar(bar: Bar): Promise<void> {
	await withStore(EXPORTED_BAR_STORE, 'readwrite', (store) => putExportedBar(store, bar));
}
