import type { Cocktail, Ingredient, RecipeLine } from '#lib/data/type/catalogue.ts';
import { getJaccardIndex } from '#lib/business/utils/jaccard.ts';
import { compareCocktailsByName } from '#lib/business/model/cocktail-filter.ts';

type SimilarCatalogue = {
	ingredients: readonly Pick<Ingredient, 'id' | 'parentId'>[];
	cocktails: readonly (Pick<Cocktail, 'id' | 'name'> & {
		lines: readonly Pick<RecipeLine, 'ingredientId' | 'isOptional'>[];
	})[];
};

const SIMILAR_COUNT = 5;
const SIMILAR_FLOOR = 0.25;

/**
 * The cocktails sharing the largest share of families with this one, down to the fifth not
 * disliked, a disliked one in its place; ties in name order. Only those sharing a quarter or more,
 * unless none does. Each with its share (Jaccard) and the families both use in this one's recipe
 * order. The id names a catalogue cocktail.
 */
export function listSimilarCocktails(
	catalogue: SimilarCatalogue,
	cocktailId: string,
	dislikedIds: ReadonlySet<string> = new Set(),
) {
	const parentIdById = new Map(
		catalogue.ingredients.map((ingredient) => [ingredient.id, ingredient.parentId]),
	);

	// Optional lines name families too. The design canvas does it the other way; this is the
	// decided rule.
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

	const ranked = catalogue.cocktails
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
		);

	const aboveFloor = ranked.filter((similar) => similar.score >= SIMILAR_FLOOR);
	const floored = aboveFloor.length > 0 ? aboveFloor : ranked;

	const fifth = floored
		.filter((similar) => !dislikedIds.has(similar.cocktail.id))
		.at(SIMILAR_COUNT - 1);

	return (fifth === undefined ? floored : floored.slice(0, floored.indexOf(fifth) + 1)).map(
		({ cocktail, score, sharedIds }) => ({
			cocktailId: cocktail.id,
			score,
			sharedIds,
		}),
	);
}
