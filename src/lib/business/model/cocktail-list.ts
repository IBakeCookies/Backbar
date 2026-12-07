import type { CocktailFilter, FilterCatalogue } from '#lib/business/model/cocktail-filter.ts';
import type { MatchingCatalogue } from '#lib/business/model/matching.ts';
import { filterCocktails } from '#lib/business/model/cocktail-filter.ts';
import { bucketMatches, listStandIns, matchCocktails } from '#lib/business/model/matching.ts';

type ListCatalogue = MatchingCatalogue & FilterCatalogue;

/** What narrows the lists and the search, beside the typed name. */
export type ListFilter = Omit<CocktailFilter, 'query'>;

const NO_FILTER: ListFilter = {
	withIds: [],
	withoutIds: [],
	strengths: [],
	tastes: [],
};

export type CocktailListMatch = ReturnType<typeof matchInNameOrder>[number];

function matchInNameOrder(
	catalogue: ListCatalogue,
	shelf: ReadonlySet<string>,
	query: string,
	filter: ListFilter,
) {
	const matchById = new Map(
		matchCocktails(catalogue, shelf).map((match) => [match.cocktailId, match]),
	);

	return filterCocktails(catalogue, {
		query,
		...filter,
	}).map((cocktail) => {
		// filterCocktails returns catalogue cocktails, and every one of them was matched.
		const match = matchById.get(cocktail.id)!;

		return {
			...match,
			standIns: listStandIns(match.lines),
		};
	});
}

export function listCocktailBuckets(
	catalogue: ListCatalogue,
	shelf: ReadonlySet<string>,
	filter = NO_FILTER,
) {
	// Bucketing keeps the order, so the last bucket lists fewest missing first.
	return bucketMatches(searchCocktails(catalogue, shelf, '', filter));
}

/** Every cocktail whose name matches, however much it is missing: fewest missing first, then by name. */
export function searchCocktails(
	catalogue: ListCatalogue,
	shelf: ReadonlySet<string>,
	query: string,
	filter = NO_FILTER,
) {
	return matchInNameOrder(catalogue, shelf, query, filter).toSorted(
		(first, second) => first.missing.length - second.missing.length,
	);
}
