import type { Cocktail, Ingredient, RecipeLine } from '#lib/data/type/catalogue.ts';
import type { Taste } from '#lib/business/model/cocktail-taste.ts';
import { foldText } from '#lib/business/utils/fold.ts';
import { traceAncestors } from '#lib/business/utils/reach.ts';
import { createWordMatcher } from '#lib/business/utils/word-match.ts';
import { getTastes } from '#lib/business/model/cocktail-taste.ts';

export type FilterCatalogue = {
	ingredients: readonly Pick<
		Ingredient,
		'id' | 'parentId' | 'sugarGramsPerLitre' | 'tasteDescriptors'
	>[];
	cocktails: readonly (Pick<Cocktail, 'id' | 'name' | 'abv'> & {
		lines: readonly Pick<RecipeLine, 'ingredientId' | 'amount' | 'unit' | 'isOptional'>[];
	})[];
};

export type Strength = NonNullable<ReturnType<typeof getStrength>>;

export type CocktailFilter = {
	query: string;
	withIds: readonly string[];
	withoutIds: readonly string[];
	strengths: readonly Strength[];
	tastes: readonly Taste[];
};

/** The ingredients of a recipe's required lines, in recipe order. */
export function listRequiredIngredientIds(
	lines: readonly Pick<RecipeLine, 'ingredientId' | 'isOptional'>[],
): string[] {
	return lines.filter((line) => !line.isOptional).map((line) => line.ingredientId);
}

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
	{ query, withIds, withoutIds, strengths, tastes }: CocktailFilter,
) {
	const isNameMatch = createWordMatcher(query);

	const ingredientById = new Map(
		catalogue.ingredients.map((ingredient) => [ingredient.id, ingredient]),
	);

	return catalogue.cocktails
		.filter((cocktail) => {
			// Required lines' ids and their ancestors: a chosen id in here, or a variant of it, is used.
			const usedIds = traceAncestors(listRequiredIngredientIds(cocktail.lines), ingredientById);
			const strength = getStrength(cocktail.abv);
			const cocktailTastes = getTastes(cocktail.lines, ingredientById);

			return (
				isNameMatch(cocktail.name) &&
				withIds.every((id) => usedIds.has(id)) &&
				!withoutIds.some((id) => usedIds.has(id)) &&
				(strengths.length === 0 || (strength !== null && strengths.includes(strength))) &&
				tastes.every((taste) => cocktailTastes.includes(taste))
			);
		})
		.toSorted(compareCocktailsByName);
}
