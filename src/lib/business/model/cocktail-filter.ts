import type { Cocktail, Ingredient, RecipeLine } from '#lib/data/type/catalogue.ts';
import { foldText } from '#lib/business/utils/fold.ts';
import { traceReach } from '#lib/business/utils/reach.ts';
import { createWordMatcher } from '#lib/business/utils/word-match.ts';

export type FilterCatalogue = {
	ingredients: readonly Pick<Ingredient, 'id' | 'parentId'>[];
	cocktails: readonly (Pick<Cocktail, 'id' | 'name' | 'abv'> & {
		lines: readonly Pick<RecipeLine, 'ingredientId' | 'isOptional'>[];
	})[];
};

export type Strength = NonNullable<ReturnType<typeof getStrength>>;

export type CocktailFilter = {
	query: string;
	withIds: readonly string[];
	withoutIds: readonly string[];
	strengths: readonly Strength[];
};

export function getStrength(abv: Cocktail['abv']) {
	if (abv === null) return null;

	if (abv <= 0.5) return 'non-alcoholic';

	if (abv <= 13) return 'weak';

	if (abv <= 20) return 'medium';

	return 'strong';
}

/** The app's name order: folded name, then id. */
export function compareCocktailsByName(
	first: { id: string; name: string },
	second: { id: string; name: string },
): number {
	const firstName = foldText(first.name);
	const secondName = foldText(second.name);

	if (firstName !== secondName) return firstName < secondName ? -1 : 1;

	return first.id < second.id ? -1 : 1;
}

export function filterCocktails(
	catalogue: FilterCatalogue,
	{ query, withIds, withoutIds, strengths }: CocktailFilter,
) {
	const isNameMatch = createWordMatcher(query);

	const parentIdById = new Map(
		catalogue.ingredients.map((ingredient) => [ingredient.id, ingredient.parentId]),
	);

	return catalogue.cocktails
		.filter((cocktail) => {
			// Required lines' ids and their ancestors: a chosen id in here, or a variant of it, is used.
			const usedIds = traceReach(
				cocktail.lines.filter((line) => !line.isOptional).map((line) => line.ingredientId),
				(id) => [parentIdById.get(id)].filter((parentId) => parentId != null),
			);

			const strength = getStrength(cocktail.abv);

			return (
				isNameMatch(cocktail.name) &&
				withIds.every((id) => usedIds.has(id)) &&
				!withoutIds.some((id) => usedIds.has(id)) &&
				(strengths.length === 0 || (strength !== null && strengths.includes(strength)))
			);
		})
		.toSorted(compareCocktailsByName);
}
