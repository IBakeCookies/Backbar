/* On /cocktails a user narrows the list without touching their shelf:
   search by name, "With" these ingredients, "Without" those, and a strength
   (non-alcoholic, weak, medium, strong).

   Tests: src/lib/business/model/cocktail-filter.test.ts (this file; arranges
     from src/lib/business/model/catalogue.fixture.ts)
   Pins: none.
   Out of scope:
   - The filter column, its state in the URL or a store, and narrowing the
     buckets on screen: those come with the page. This slice only answers
     which cocktails pass.
   - The taste filter (BACKLOG.md, Release 2) and preferred-strength stats
     (Release 3).
   - Correcting upstream ABV bugs: Benton's Old Fashioned (0.34 %) and
     Central Park to Lumphini (1.23 %) keep upstream's number (the user,
     2026-12-02).
   Read before building:
   - BACKLOG.md, Release 1: the search, With, Without and strength items.
   - src/lib/business/model/matching.test.ts: the fixture and the catalogue
     field names; type this module's parameters the same way.
   Decisions:
   - `filterCocktails(catalogue, { query, withIds, withoutIds, strengths })`
     returns the cocktails that pass every filter, sorted by folded name,
     ties by id. An empty query, list or strength set filters nothing.
   - Search (the user's pick; Fable recommended word starts, rejected for
     this): fold both sides (NFD, strip combining marks, lowercase, delete
     ' and ’). Each whitespace-separated query word must occur anywhere in
     the folded name. Rejected: matching the whole query as one substring,
     because "gin tonic" would miss "Gin & Tonic" and "mai tai" would miss
     Mai-Tai.
   - With keeps a cocktail when, for every chosen ingredient, a required line
     names it or any of its descendants. Without drops a cocktail when a
     required line names a chosen ingredient or a descendant. Optional lines
     and recipe substitutes count for neither, matching "optional lines
     never count". Descendants follow the catalogue's `parentId`: one tree
     with matching (the user), so Vodka does not catch Vodka Citron.
   - `getStrength(abv)` is the one definition, which Release 3's bands reuse
     (its "low" is non-alcoholic plus weak): ≤ 0.5 non-alcoholic, ≤ 13 weak,
     ≤ 20 medium, above that strong; null abv has no strength and fails any
     chosen strength. Rejected: non-alcoholic as exactly 0, which files the
     bitters-dash drinks (Non-Alc Hurricane 0.28 %) under weak. */

import { describe, expect, it } from 'vitest';
import { catalogueFixture } from '#lib/business/model/catalogue.fixture.ts';
import { filterCocktails, getStrength } from '#lib/business/model/cocktail-filter.ts';

type Filter = Parameters<typeof filterCocktails>[1];

const NO_FILTER = {
	query: '',
	withIds: [],
	withoutIds: [],
	strengths: [],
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

		it('ignores apostrophes', () => {
			expect(
				filterIds({
					query: 'tommys',
				}),
			).toEqual(['tommys-margarita']);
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
			).toEqual(['citron-sour', 'curacao-sour', 'tom-sour', 'whiskey-sour']);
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

	it('applies every filter together', () => {
		expect(
			filterIds({
				query: 'sour',
				withoutIds: ['vodka-citron'],
			}),
		).toEqual(['curacao-sour', 'tom-sour', 'whiskey-sour']);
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
