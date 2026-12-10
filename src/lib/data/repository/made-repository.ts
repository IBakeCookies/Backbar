/**
 * Read-all and per-entry access to the `made` object store, one entry per press
 * of I made it, so taking one press back leaves the others.
 *
 * Returned as-is (`unknown`): `resolveMadeLog` (`business/model/made-log.ts`)
 * validates every read against the catalogue.
 */

import type { MadeEntry } from '#lib/data/type/made-entry.ts';
import { MADE_STORE, putMadeEntry, withStore } from '#lib/data/storage/indexed-db.ts';

export function $readMadeLog(): Promise<unknown> {
	return withStore(MADE_STORE, 'readonly', (store) => store.getAll());
}

export async function $createMadeEntry(entry: MadeEntry): Promise<void> {
	await withStore(MADE_STORE, 'readwrite', (store) => putMadeEntry(store, entry));
}

export async function $deleteMadeEntry(entryId: string): Promise<void> {
	await withStore(MADE_STORE, 'readwrite', (store) => store.delete(entryId));
}
