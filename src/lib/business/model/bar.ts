import type { Bar } from '#lib/data/type/bar.ts';
import type { Cocktail, Ingredient } from '#lib/data/type/catalogue.ts';
import { resolveMadeLog } from '#lib/business/model/made-log.ts';
import { resolveNotes } from '#lib/business/model/note.ts';
import { resolveOwnCocktails } from '#lib/business/model/own-cocktail.ts';
import { resolveParty } from '#lib/business/model/party.ts';
import { resolveRatings } from '#lib/business/model/rating.ts';
import { resolveShelf } from '#lib/business/model/shelf.ts';

/** A bar as stored, imported or last exported, not yet checked. */
export type GivenBar = Partial<Record<keyof Bar, unknown>>;

/** The given bar kept to what the catalogue has, each own cocktail as the catalogue's cocktails are. */
export function resolveBar(
	given: GivenBar,
	{
		ingredients,
		cocktails,
	}: {
		ingredients: readonly Pick<Ingredient, 'id' | 'strength'>[];
		cocktails: readonly Pick<Cocktail, 'id'>[];
	},
) {
	// First, so the ratings, notes, picks and log resolve against a catalogue that has them.
	const ownCocktails = resolveOwnCocktails(
		given.ownCocktails,
		new Map(ingredients.map((ingredient) => [ingredient.id, ingredient])),
		new Set(cocktails.map((cocktail) => cocktail.id)),
	);

	const cocktailIds = new Set([...cocktails, ...ownCocktails].map((cocktail) => cocktail.id));
	const ingredientIds = new Set(ingredients.map((ingredient) => ingredient.id));

	return {
		shelf: resolveShelf(given.shelf, ingredientIds),
		ratings: resolveRatings(given.ratings, cocktailIds),
		ownCocktails,
		notes: resolveNotes(given.notes, cocktailIds),
		party: resolveParty(given.party, cocktailIds),
		madeLog: resolveMadeLog(given.madeLog, cocktailIds),
		runningLow: resolveShelf(given.runningLow, ingredientIds),
	};
}
