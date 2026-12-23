/* On /cocktails a user narrows the list without touching their shelf:
   search by name, "With" these ingredients, "Without" those, a strength
   (non-alcoholic, weak, medium, strong), and tastes. */

import { describe, expect, it } from 'vitest';
import { catalogueFixture } from '#lib/business/model/catalogue.fixture.ts';
import { filterCocktails, getStrength } from '#lib/business/model/cocktail-filter.ts';

type Filter = Parameters<typeof filterCocktails>[1];

const NO_FILTER = {
	query: '',
	withIds: [],
	withoutIds: [],
	strengths: [],
	tastes: [],
};

function filterIds(change: Partial<Filter>) {
	return filterCocktails(catalogueFixture, {
		...NO_FILTER,
		...change,
	}).map((cocktail) => cocktail.id);
}

describe('filterCocktails', () => {
	describe('search', () => {
		it('finds a cocktail by any part of its name', () => {
			expect(
				filterIds({
					query: 'garit',
				}),
			).toEqual(['margarita', 'tommys-margarita']);
		});

		it('ignores case and accents', () => {
			expect(
				filterIds({
					query: 'PINA',
				}),
			).toEqual(['pina-colada']);
		});

		it.each([
			['tommys', 'tommys-margarita'],
			['dead mans', 'dead-mans-handle'],
		])('ignores apostrophes: %j finds %s', (query, cocktailId) => {
			expect(
				filterIds({
					query,
				}),
			).toEqual([cocktailId]);
		});

		it('matches each typed word on its own', () => {
			expect(
				filterIds({
					query: 'mai tai',
				}),
			).toEqual(['mai-tai']);
		});

		it('sorts the results by name, accents folded', () => {
			expect(
				filterIds({
					query: 'sour',
				}),
			).toEqual(['citron-sour', 'curacao-sour', 'z-ecume-sour', 'tom-sour', 'whiskey-sour']);
		});

		it.each(['', '   '])('shows every cocktail for the query %j', (query) => {
			expect(
				filterIds({
					query,
				}),
			).toHaveLength(catalogueFixture.cocktails.length);
		});
	});

	describe('With', () => {
		it('keeps the cocktails that use every chosen ingredient', () => {
			expect(
				filterIds({
					withIds: ['light-rum', 'lime-juice'],
				}),
			).toEqual(['daiquiri', 'mai-tai']);
		});

		it('catches a variant of a chosen ingredient', () => {
			expect(
				filterIds({
					withIds: ['gin'],
				}),
			).toContain('tom-sour');
		});

		it('catches a variant at any depth', () => {
			expect(
				filterIds({
					withIds: ['spirits'],
				}),
			).toContain('margarita');
		});

		it('follows the overridden tree, so Vodka does not catch Vodka Citron', () => {
			expect(
				filterIds({
					withIds: ['vodka'],
				}),
			).not.toContain('citron-sour');
		});

		it('ignores optional lines', () => {
			expect(
				filterIds({
					withIds: ['agave-syrup'],
				}),
			).toEqual(['tommys-margarita']);
		});
	});

	describe('Without', () => {
		it('drops the cocktails that use a chosen ingredient', () => {
			expect(
				filterIds({
					withoutIds: ['lime-juice'],
				}),
			).not.toContain('daiquiri');
		});

		it('drops the cocktails that use a variant of it', () => {
			expect(
				filterIds({
					withoutIds: ['gin'],
				}),
			).not.toContain('tom-sour');
		});

		it('keeps a cocktail that uses only its parent', () => {
			expect(
				filterIds({
					withoutIds: ['lime-juice'],
				}),
			).toContain('curacao-sour');
		});

		it('keeps a cocktail that uses it only as an optional line', () => {
			expect(
				filterIds({
					withoutIds: ['egg-white'],
				}),
			).toContain('whiskey-sour');
		});
	});

	describe('strength', () => {
		it('keeps the cocktails of the chosen strength', () => {
			expect(
				filterIds({
					strengths: ['non-alcoholic'],
				}),
			).toEqual(['double-lime', 'salty-lime', 'tonic-rickey']);
		});

		it('drops a cocktail without an abv while any strength is chosen', () => {
			expect(
				filterIds({
					strengths: ['non-alcoholic', 'weak', 'medium', 'strong'],
				}),
			).not.toContain('reno');
		});

		it('keeps a cocktail without an abv when no strength is chosen', () => {
			expect(filterIds({})).toContain('reno');
		});
	});

	// What gives a cocktail its tastes: cocktail-taste.test.ts.
	it('keeps the cocktails that have every chosen taste', () => {
		const words: Record<string, string> = {
			'lime-juice': 'sour',
			'citrus-juice': 'sour',
			'orange-curacao': 'fruity',
		};

		const catalogue = {
			...catalogueFixture,
			ingredients: catalogueFixture.ingredients.map((ingredient) => ({
				...ingredient,
				tasteDescriptors: ingredient.id in words ? [words[ingredient.id]] : [],
			})),
		};

		const cocktails = filterCocktails(catalogue, {
			...NO_FILTER,
			tastes: ['sour', 'fruity'],
		});

		// Daiquiri is Sour alone.
		expect(cocktails.map((cocktail) => cocktail.id)).toEqual(['curacao-sour', 'mai-tai']);
	});

	it('applies the search and a filter together', () => {
		expect(
			filterIds({
				query: 'sour',
				withoutIds: ['vodka-citron'],
			}),
		).toEqual(['curacao-sour', 'z-ecume-sour', 'tom-sour', 'whiskey-sour']);
	});
});

describe('getStrength', () => {
	it.each([
		[0, 'non-alcoholic'],
		[0.5, 'non-alcoholic'],
		[0.51, 'weak'],
		[13, 'weak'],
		[13.01, 'medium'],
		[20, 'medium'],
		[20.01, 'strong'],
		[null, null],
	])('reads %j %% as %j', (abv, strength) => {
		expect(getStrength(abv)).toBe(strength);
	});
});
