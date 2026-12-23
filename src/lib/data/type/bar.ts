import type { MadeEntry } from '#lib/data/type/made-entry.ts';
import type { OwnCocktail } from '#lib/data/type/own-cocktail.ts';
import type { Rating } from '#lib/data/type/rating.ts';

/** Everything the user keeps: what an export holds and an import replaces. */
export type Bar = {
	shelf: readonly string[];
	/** By cocktail id, as the notes are. */
	ratings: ReadonlyMap<string, Rating>;
	ownCocktails: readonly OwnCocktail[];
	notes: ReadonlyMap<string, string>;
	/** Servings by cocktail id. */
	party: ReadonlyMap<string, number>;
	madeLog: readonly MadeEntry[];
	runningLow: readonly string[];
};
