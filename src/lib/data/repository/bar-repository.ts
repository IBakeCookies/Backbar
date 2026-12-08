import type { Rating } from '#lib/data/type/rating.ts';
import {
	putRating,
	putShelfIngredient,
	RATING_STORE,
	SHELF_STORE,
	withTransaction,
} from '#lib/data/storage/indexed-db.ts';

/** Replaces the saved shelf and ratings in one transaction, so a write that fails partway keeps the whole old bar. */
export async function $importBar(
	shelf: string[],
	ratings: ReadonlyMap<string, Rating>,
): Promise<void> {
	await withTransaction([SHELF_STORE, RATING_STORE], 'readwrite', (transaction) => {
		const shelfStore = transaction.objectStore(SHELF_STORE);
		const ratingStore = transaction.objectStore(RATING_STORE);

		shelfStore.clear();
		ratingStore.clear();

		for (const ingredientId of shelf) putShelfIngredient(shelfStore, ingredientId);

		for (const [cocktailId, rating] of ratings) putRating(ratingStore, cocktailId, rating);
	});
}
