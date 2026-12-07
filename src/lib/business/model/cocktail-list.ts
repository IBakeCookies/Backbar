import type { FilterCatalogue } from '#lib/business/model/cocktail-filter.ts';
import type { MatchingCatalogue } from '#lib/business/model/matching.ts';
import { filterCocktails } from '#lib/business/model/cocktail-filter.ts';
import { bucketMatches, listStandIns, matchCocktails } from '#lib/business/model/matching.ts';

type ListCatalogue = MatchingCatalogue & FilterCatalogue;

export type CocktailListMatch = ReturnType<typeof matchInNameOrder>[number];

function matchInNameOrder(catalogue: ListCatalogue, shelf: ReadonlySet<string>, query: string) {
	const matchById = new Map(
		matchCocktails(catalogue, shelf).map((match) => [match.cocktailId, match]),
	);

	return filterCocktails(catalogue, {
		query,
		withIds: [],
		withoutIds: [],
		strengths: [],
	}).map((cocktail) => {
		// filterCocktails returns catalogue cocktails, and every one of them was matched.
		const match = matchById.get(cocktail.id)!;

		return {
			...match,
			standIns: listStandIns(match.lines),
		};
	});
}

export function listCocktailBuckets(catalogue: ListCatalogue, shelf: ReadonlySet<string>) {
	return bucketMatches(matchInNameOrder(catalogue, shelf, ''));
}

/** Every cocktail whose name matches, however much it is missing: fewest missing first, then by name. */
export function searchCocktails(
	catalogue: ListCatalogue,
	shelf: ReadonlySet<string>,
	query: string,
) {
	return matchInNameOrder(catalogue, shelf, query).toSorted(
		(first, second) => first.missing.length - second.missing.length,
	);
}
