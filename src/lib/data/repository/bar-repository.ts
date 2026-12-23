import type { Bar } from '#lib/data/type/bar.ts';
import {
	EXPORTED_BAR_STORE,
	isReloadDue,
	MADE_STORE,
	NOTE_STORE,
	OWN_COCKTAIL_STORE,
	PARTY_STORE,
	putExportedBar,
	putIngredientId,
	putMadeEntry,
	putNote,
	putOwnCocktail,
	putPartyPick,
	putRating,
	RATING_STORE,
	RUNNING_LOW_STORE,
	SHELF_STORE,
	withTransaction,
} from '#lib/data/storage/indexed-db.ts';

/** Whether a save opened a newer build's database, so the page should reload into that build. */
export function $readIsReloadDue(): boolean {
	return isReloadDue();
}

/** Replaces the saved shelf, ratings, own cocktails, notes, party list, made log and running-low marks, and records them as the bar last exported, in one transaction, so a write that fails partway keeps the whole old bar. */
export async function $importBar(bar: Bar): Promise<void> {
	await withTransaction(
		[
			SHELF_STORE,
			RATING_STORE,
			OWN_COCKTAIL_STORE,
			NOTE_STORE,
			PARTY_STORE,
			MADE_STORE,
			RUNNING_LOW_STORE,
			EXPORTED_BAR_STORE,
		],
		'readwrite',
		(transaction) => {
			const shelfStore = transaction.objectStore(SHELF_STORE);
			const ratingStore = transaction.objectStore(RATING_STORE);
			const ownCocktailStore = transaction.objectStore(OWN_COCKTAIL_STORE);
			const noteStore = transaction.objectStore(NOTE_STORE);
			const partyStore = transaction.objectStore(PARTY_STORE);
			const madeStore = transaction.objectStore(MADE_STORE);
			const runningLowStore = transaction.objectStore(RUNNING_LOW_STORE);

			shelfStore.clear();
			ratingStore.clear();
			ownCocktailStore.clear();
			noteStore.clear();
			partyStore.clear();
			madeStore.clear();
			runningLowStore.clear();

			for (const ingredientId of bar.shelf) putIngredientId(shelfStore, ingredientId);

			for (const [cocktailId, rating] of bar.ratings) putRating(ratingStore, cocktailId, rating);

			for (const ownCocktail of bar.ownCocktails) putOwnCocktail(ownCocktailStore, ownCocktail);

			for (const [cocktailId, note] of bar.notes) putNote(noteStore, cocktailId, note);

			for (const [cocktailId, servings] of bar.party)
				putPartyPick(partyStore, cocktailId, servings);

			for (const entry of bar.madeLog) putMadeEntry(madeStore, entry);

			for (const ingredientId of bar.runningLow) putIngredientId(runningLowStore, ingredientId);

			putExportedBar(transaction.objectStore(EXPORTED_BAR_STORE), bar);
		},
	);
}
