import type { Cocktail, RecipeLine, TranslatableName } from '#lib/data/type/catalogue.ts';

/** A cocktail the user added, saved as entered: what a recipe derives from it is worked out on read. */
export type OwnCocktail = Pick<Cocktail, 'id' | 'name' | 'instructions'> & {
	method: TranslatableName;
	lines: Pick<RecipeLine, 'ingredientId' | 'amount' | 'unit' | 'isOptional'>[];
};
