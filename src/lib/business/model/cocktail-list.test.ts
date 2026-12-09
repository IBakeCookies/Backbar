/* The two lists /cocktails shows: the buckets, in name order but the last
   fewest missing first, and a search over every cocktail, fewest missing first. */

import { describe, expect, it } from 'vitest';
import { catalogueFixture } from '#lib/business/model/catalogue.fixture.ts';
import {
	listCocktailBuckets,
	listFilteredBuckets,
	searchCocktails,
} from '#lib/business/model/cocktail-list.ts';

function searchIds(shelf: string[], query: string) {
	return searchCocktails(catalogueFixture, new Set(shelf), query).map((match) => match.cocktailId);
}

describe('listCocktailBuckets', () => {
	it('lists each bucket in name order', () => {
		// The fixture holds them as Double Lime, Écume Sour, Dead Man's Handle.
		expect(
			listCocktailBuckets(catalogueFixture, new Set()).away[1].map((match) => match.cocktailId),
		).toEqual(['dead-mans-handle', 'double-lime', 'z-ecume-sour']);
	});

	it('lists the last bucket fewest missing first', () => {
		// Five Away is missing 5, Four Away 4; by name Five Away comes first.
		expect(
			listCocktailBuckets(catalogueFixture, new Set()).away[4].map((match) => match.cocktailId),
		).toEqual(['four-away', 'five-away']);
	});
});

describe('searchCocktails', () => {
	it('finds a cocktail however much it is missing', () => {
		expect(searchIds([], 'five away')).toEqual(['five-away']);
	});

	it('lists the cocktails missing least first', () => {
		// Tommy's Margarita is ready; Margarita still lacks Triple Sec.
		expect(searchIds(['tequila-blanco', 'lime-juice', 'agave-syrup'], 'margarita')).toEqual([
			'tommys-margarita',
			'margarita',
		]);
	});

	it('breaks a tie by name', () => {
		expect(searchIds([], 'sour')).toEqual([
			'z-ecume-sour',
			'citron-sour',
			'curacao-sour',
			'tom-sour',
			'whiskey-sour',
		]);
	});
});

describe('listFilteredBuckets', () => {
	const filter = {
		withIds: ['light-rum'],
		withoutIds: [],
		strengths: [],
		tastes: [],
	};

	it('counts each list against the unfiltered list missing as much', () => {
		// Campari makes Écume Sour ready, which light rum then drops.
		const shelf = new Set(['campari']);
		const all = listCocktailBuckets(catalogueFixture, shelf);
		const { ready, away } = listFilteredBuckets(catalogueFixture, shelf, filter);

		expect(ready.matches).toEqual([]);
		expect(ready.totalCount).toBe(all.ready.length);

		expect(away.map((list) => [list.missingCount, list.totalCount])).toEqual([
			[1, all.away[1].length],
			[2, all.away[2].length],
			[3, all.away[3].length],
			[4, all.away[4].length],
		]);

		// Light rum keeps Dead Man's Handle and drops Double Lime.
		expect(away[0].matches.length).toBeLessThan(away[0].totalCount);
	});

	it('leaves only the last list open-ended', () => {
		expect(
			listFilteredBuckets(catalogueFixture, new Set(), filter).away.map((list) => list.isOpenEnded),
		).toEqual([false, false, false, true]);
	});
});
