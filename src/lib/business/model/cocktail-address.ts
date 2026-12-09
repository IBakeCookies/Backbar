import type { Strength } from '#lib/business/model/cocktail-filter.ts';
import type { ListFilter } from '#lib/business/model/cocktail-list.ts';
import type { Taste } from '#lib/business/model/cocktail-taste.ts';
import { readUniqueParams } from '#lib/business/utils/search-param.ts';

// Reads only, so a read-only URL's search params (SvelteKit's page.url) fit.
export type AddressParams = Pick<URLSearchParams, 'get' | 'getAll'>;

const QUERY_KEY = 'q';
const DISLIKED_KEY = 'disliked';
const SHOW_DISLIKED = 'show';

// A list repeats its key, one value each.
const LIST_KEY: Record<keyof ListFilter, string> = {
	withIds: 'with',
	withoutIds: 'without',
	strengths: 'strength',
	tastes: 'taste',
};

// Total, so a new strength or taste fails to compile until an address reads it back.
const IS_STRENGTH: Record<Strength, true> = {
	'non-alcoholic': true,
	weak: true,
	medium: true,
	strong: true,
};

const IS_TASTE: Record<Taste, true> = {
	sour: true,
	sweet: true,
	bitter: true,
	dry: true,
	fruity: true,
	herbal: true,
	spicy: true,
};

/** /cocktails' search, filter and Show disliked from its address, which anyone can edit: an unknown value drops out, a repeated one counts once. */
export function readCocktailAddress(
	searchParams: AddressParams,
	ingredientIds: ReadonlySet<string>,
): { query: string; filter: ListFilter; withDisliked?: boolean } {
	const isIngredient = (id: string): id is string => ingredientIds.has(id);
	const disliked = searchParams.get(DISLIKED_KEY);

	return {
		query: searchParams.get(QUERY_KEY) ?? '',
		filter: {
			withIds: readUniqueParams(searchParams, LIST_KEY.withIds, isIngredient),
			withoutIds: readUniqueParams(searchParams, LIST_KEY.withoutIds, isIngredient),
			strengths: readUniqueParams(searchParams, LIST_KEY.strengths, (value): value is Strength =>
				Object.hasOwn(IS_STRENGTH, value),
			),
			tastes: readUniqueParams(searchParams, LIST_KEY.tastes, (value): value is Taste =>
				Object.hasOwn(IS_TASTE, value),
			),
		},
		// Left out with its key, as the write leaves it out.
		...(disliked !== null && {
			withDisliked: disliked === SHOW_DISLIKED,
		}),
	};
}

/** The address's search for /cocktails' search, filter and Show disliked, `?` included; an empty field leaves its key out, so nothing set is ''. */
export function writeCocktailAddress(
	query: string,
	filter: ListFilter,
	withDisliked = false,
): string {
	const searchParams = new URLSearchParams();

	if (query !== '') searchParams.set(QUERY_KEY, query);

	for (const [field, key] of Object.entries(LIST_KEY)) {
		for (const value of filter[field as keyof ListFilter]) searchParams.append(key, value);
	}

	if (withDisliked) searchParams.set(DISLIKED_KEY, SHOW_DISLIKED);

	const search = searchParams.toString();

	return search === '' ? '' : `?${search}`;
}
