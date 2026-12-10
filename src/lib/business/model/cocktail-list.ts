import type { CocktailFilter, FilterCatalogue } from '#lib/business/model/cocktail-filter.ts';
import type { MatchingCatalogue } from '#lib/business/model/matching.ts';
import { moveItemsToEnd } from '#lib/business/utils/move-to-end.ts';
import { pickSuggestions } from '#lib/business/utils/suggestion.ts';
import { createStartMatcher } from '#lib/business/utils/word-match.ts';
import { filterCocktails } from '#lib/business/model/cocktail-filter.ts';
import {
	bucketMatches,
	matchCocktails,
	OPEN_ENDED_MISSING_COUNT,
} from '#lib/business/model/matching.ts';

type ListCatalogue = MatchingCatalogue & FilterCatalogue;

/** What narrows the lists and the search, beside the typed name. */
export type ListFilter = Omit<CocktailFilter, 'query'>;

export const NO_FILTER: ListFilter = {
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

	// filterCocktails returns catalogue cocktails, and every one of them was matched.
	return filterCocktails(catalogue, {
		query,
		...filter,
	}).map((cocktail) => matchById.get(cocktail.id)!);
}

export function listCocktailBuckets(
	catalogue: ListCatalogue,
	shelf: ReadonlySet<string>,
	filter = NO_FILTER,
	dislikedIds: ReadonlySet<string> = new Set(),
) {
	// Bucketing keeps the order, so each bucket lists a disliked cocktail last and the last one fewest missing first.
	return bucketMatches(searchCocktails(catalogue, shelf, '', filter, dislikedIds));
}

/** Each list the filter narrows, joined by missing count to the same list unfiltered; the last one is open-ended. */
export function listFilteredBuckets(
	catalogue: ListCatalogue,
	shelf: ReadonlySet<string>,
	filter: ListFilter,
	dislikedIds: ReadonlySet<string> = new Set(),
) {
	const all = listCocktailBuckets(catalogue, shelf);
	const allAway: Readonly<Record<string, readonly CocktailListMatch[]>> = all.away;
	const { ready, away } = listCocktailBuckets(catalogue, shelf, filter, dislikedIds);

	return {
		ready: {
			matches: ready,
			totalCount: all.ready.length,
		},
		away: Object.entries(away).map(([key, matches]) => {
			const missingCount = Number(key);

			return {
				missingCount,
				matches,
				totalCount: allAway[key].length,
				isOpenEnded: missingCount === OPEN_ENDED_MISSING_COUNT,
			};
		}),
	};
}

/** Every cocktail whose name matches, however much it is missing: a disliked one last, then fewest missing first, then by name. */
export function searchCocktails(
	catalogue: ListCatalogue,
	shelf: ReadonlySet<string>,
	query: string,
	filter = NO_FILTER,
	dislikedIds: ReadonlySet<string> = new Set(),
) {
	return moveItemsToEnd(
		matchInNameOrder(catalogue, shelf, query, filter).toSorted(
			(first, second) => first.missing.length - second.missing.length,
		),
		(match) => dislikedIds.has(match.cocktailId),
	);
}

/** What the party page's picker offers: the cocktails whose name holds the query, past `excludedIds`, a name starting with it first, then in search order. Nothing for a blank query. */
export function suggestCocktails(
	catalogue: ListCatalogue,
	shelf: ReadonlySet<string>,
	query: string,
	excludedIds: ReadonlySet<string>,
	dislikedIds: ReadonlySet<string>,
) {
	if (query.trim() === '') return [];

	const isStart = createStartMatcher(query);
	// The filter's view of the cocktails, which carries their names.
	const cocktails: FilterCatalogue['cocktails'] = catalogue.cocktails;
	const nameById = new Map(cocktails.map((cocktail) => [cocktail.id, cocktail.name]));

	return pickSuggestions(
		searchCocktails(catalogue, shelf, query, NO_FILTER, dislikedIds).filter(
			(match) => !excludedIds.has(match.cocktailId),
		),
		(match) => isStart(nameById.get(match.cocktailId)!),
	).map((match) => ({
		id: match.cocktailId,
	}));
}
