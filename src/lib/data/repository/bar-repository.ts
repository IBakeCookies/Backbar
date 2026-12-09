import type { OwnCocktail } from '#lib/data/type/own-cocktail.ts';
import type { Rating } from '#lib/data/type/rating.ts';
import {
	OWN_COCKTAIL_STORE,
	putOwnCocktail,
	putRating,
	putShelfIngredient,
	RATING_STORE,
	SHELF_STORE,
	withTransaction,
} from '#lib/data/storage/indexed-db.ts';

/** Replaces the saved shelf, ratings and own cocktails in one transaction, so a write that fails partway keeps the whole old bar. */
export async function $importBar(
	shelf: string[],
	ratings: ReadonlyMap<string, Rating>,
	ownCocktails: OwnCocktail[],
): Promise<void> {
	await withTransaction(
		[SHELF_STORE, RATING_STORE, OWN_COCKTAIL_STORE],
		'readwrite',
		(transaction) => {
			const shelfStore = transaction.objectStore(SHELF_STORE);
			const ratingStore = transaction.objectStore(RATING_STORE);
			const ownCocktailStore = transaction.objectStore(OWN_COCKTAIL_STORE);

			shelfStore.clear();
			ratingStore.clear();
			ownCocktailStore.clear();

			for (const ingredientId of shelf) putShelfIngredient(shelfStore, ingredientId);

			for (const [cocktailId, rating] of ratings) putRating(ratingStore, cocktailId, rating);

			for (const ownCocktail of ownCocktails) putOwnCocktail(ownCocktailStore, ownCocktail);
		},
	);
}
