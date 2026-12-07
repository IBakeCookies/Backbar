import type { Ingredient, RecipeLine } from '#lib/data/type/catalogue.ts';
import { createNameMatcher } from '#lib/business/utils/word-match.ts';
import { countLinesByIngredientId } from '#lib/business/model/shelf-tree.ts';

type SuggestionCatalogue = {
	ingredients: readonly Pick<Ingredient, 'id' | 'parentId' | 'name'>[];
	cocktails: readonly {
		lines: readonly Pick<RecipeLine, 'ingredientId'>[];
	}[];
};

const SUGGESTION_LIMIT = 6;

/**
 * The ingredients whose English or German name holds the query, past `excludedIds`: a name
 * starting with it first, then by how many recipe lines name it. Nothing for a blank query.
 */
export function suggestIngredients(
	catalogue: SuggestionCatalogue,
	query: string,
	excludedIds: readonly string[],
) {
	if (query.trim() === '') return [];

	const { isMatch, isStart } = createNameMatcher(query);
	const lineCountById = countLinesByIngredientId(catalogue.cocktails);
	const parentIds = new Set(catalogue.ingredients.map((ingredient) => ingredient.parentId));

	return catalogue.ingredients
		.filter(({ id, name }) => !excludedIds.includes(id) && isMatch(name))
		.toSorted(
			(first, second) =>
				Number(isStart(second.name)) - Number(isStart(first.name)) ||
				(lineCountById.get(second.id) ?? 0) - (lineCountById.get(first.id) ?? 0),
		)
		.slice(0, SUGGESTION_LIMIT)
		.map(({ id }) => ({
			id,
			hasVariants: parentIds.has(id),
		}));
}
