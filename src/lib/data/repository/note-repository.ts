/**
 * Read-all and per-cocktail access to the `note` object store. A write touches
 * only its own cocktail's record, so two tabs never undo each other's notes.
 *
 * Returned as-is (`unknown`): `resolveNotes` (`business/model/note.ts`)
 * validates every read against the catalogue.
 */

import { NOTE_STORE, putNote, withStore } from '#lib/data/storage/indexed-db.ts';

export function $readNotes(): Promise<unknown> {
	return withStore(NOTE_STORE, 'readonly', (store) => store.getAll());
}

/** An upsert: a new note replaces the cocktail's old one. */
export async function $updateNote(cocktailId: string, note: string): Promise<void> {
	await withStore(NOTE_STORE, 'readwrite', (store) => putNote(store, cocktailId, note));
}

export async function $deleteNote(cocktailId: string): Promise<void> {
	await withStore(NOTE_STORE, 'readwrite', (store) => store.delete(cocktailId));
}
