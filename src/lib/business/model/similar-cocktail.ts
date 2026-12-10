import type { Cocktail, Ingredient, RecipeLine } from '#lib/data/type/catalogue.ts';
import { getJaccardIndex } from '#lib/business/utils/jaccard.ts';
import { moveItemsToEnd } from '#lib/business/utils/move-to-end.ts';
import { compareCocktailsByName } from '#lib/business/model/cocktail-filter.ts';

type SimilarCatalogue = {
	ingredients: readonly Pick<Ingredient, 'id' | 'parentId'>[];
	cocktails: readonly (Pick<Cocktail, 'id' | 'name'> & {
		lines: readonly Pick<RecipeLine, 'ingredientId' | 'isOptional'>[];
	})[];
};

const SIMILAR_COUNT = 5;

/**
 * The five cocktails not disliked sharing the largest share of families with this one, then the
 * disliked ones sharing some, and as large a share as the fifth; ties in name order, each with the
 * families both use in this one's recipe order. The id names a catalogue cocktail.
 */
export function listSimilarCocktails(
	catalogue: SimilarCatalogue,
	cocktailId: string,
	dislikedIds: ReadonlySet<string> = new Set(),
) {
	const parentIdById = new Map(
		catalogue.ingredients.map((ingredient) => [ingredient.id, ingredient.parentId]),
	);

	// Optional lines name families too, and the five drop no cocktail for sharing none. The design
	// canvas does both the other way; this is the decided rule.
	const namedIds = new Set(
		catalogue.cocktails.flatMap((cocktail) => cocktail.lines.map((line) => line.ingredientId)),
	);

	/** The highest ancestor some recipe names, or the ingredient itself. */
	function getFamily(ingredientId: string) {
		let family = ingredientId;

		for (let id = parentIdById.get(ingredientId); id != null; id = parentIdById.get(id)) {
			if (namedIds.has(id)) family = id;
		}

		return family;
	}

	function listFamilies(cocktail: SimilarCatalogue['cocktails'][number]) {
		return new Set(
			cocktail.lines.filter((line) => !line.isOptional).map((line) => getFamily(line.ingredientId)),
		);
	}

	const families = listFamilies(
		catalogue.cocktails.find((cocktail) => cocktail.id === cocktailId)!,
	);

	const ranked = moveItemsToEnd(
		catalogue.cocktails
			.filter((cocktail) => cocktail.id !== cocktailId)
			.map((cocktail) => {
				const otherFamilies = listFamilies(cocktail);

				return {
					cocktail,
					score: getJaccardIndex(families, otherFamilies),
					sharedIds: [...families].filter((id) => otherFamilies.has(id)),
				};
			})
			.toSorted(
				(first, second) =>
					second.score - first.score || compareCocktailsByName(first.cocktail, second.cocktail),
			),
		(similar) => dislikedIds.has(similar.cocktail.id),
	);

	return ranked
		.filter(
			(similar, index) =>
				index < SIMILAR_COUNT ||
				(dislikedIds.has(similar.cocktail.id) &&
					similar.score > 0 &&
					similar.score >= ranked[SIMILAR_COUNT - 1].score),
		)
		.map(({ cocktail, sharedIds }) => ({
			cocktailId: cocktail.id,
			sharedIds,
		}));
}
