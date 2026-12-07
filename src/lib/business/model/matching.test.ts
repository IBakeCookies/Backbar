/* Given the bottles on a user's shelf, every cocktail is ready now, or 1, 2, 3
   or 4 or more distinct ingredients away; and each recipe line says what fills
   it: the bottle itself, a stand-in ("Triple Sec instead of Cointreau"), a
   recipe substitute, or something made from a bottle ("from Lime"). The
   `/shelf` list knows which entries are only headings and how often recipes
   name each one. */

import { describe, expect, it } from 'vitest';
import { catalogueFixture } from '#lib/business/model/catalogue.fixture.ts';
import {
	bucketMatches,
	expandShelf,
	listStandIns,
	matchCocktails,
} from '#lib/business/model/matching.ts';

function match(shelf: string[], cocktailId: string) {
	const found = matchCocktails(catalogueFixture, new Set(shelf)).find(
		(candidate) => candidate.cocktailId === cocktailId,
	);

	if (!found) throw new Error(`no match for ${cocktailId}`);

	return found;
}

function matchLine(shelf: string[], cocktailId: string, ingredientId: string) {
	const found = match(shelf, cocktailId).lines.find((line) => line.ingredientId === ingredientId);

	if (!found) throw new Error(`${cocktailId} has no ${ingredientId} line`);

	return found;
}

describe('matchCocktails', () => {
	describe('what is missing', () => {
		it('misses nothing when the shelf holds every line', () => {
			expect(match(['tequila-blanco', 'triple-sec', 'lime-juice'], 'margarita').missing).toEqual(
				[],
			);
		});

		it('lists the ingredients the shelf lacks, in recipe order', () => {
			expect(match(['triple-sec'], 'margarita').missing).toEqual(['tequila-blanco', 'lime-juice']);
		});

		it('never counts an optional line as missing', () => {
			expect(
				match(['bourbon-whiskey', 'lemon-juice', 'simple-syrup'], 'whiskey-sour').missing,
			).toEqual([]);
		});

		it('never counts water as missing', () => {
			expect(match(['lime-juice', 'salt'], 'salty-lime').missing).toEqual([]);
		});

		it('counts salt like any other ingredient', () => {
			expect(match(['lime-juice'], 'salty-lime').missing).toEqual(['salt']);
		});

		it('counts sugar like any other ingredient', () => {
			expect(match(['light-rum'], 'sugar-rum').missing).toEqual(['sugar']);
		});

		it('counts an ingredient two lines name once', () => {
			expect(match([], 'double-lime').missing).toEqual(['lime-juice']);
		});

		it('misses every line on an empty shelf', () => {
			expect(match([], 'margarita').missing).toEqual([
				'tequila-blanco',
				'triple-sec',
				'lime-juice',
			]);
		});
	});

	describe('what fills a line', () => {
		it('fills a line with its own ingredient', () => {
			expect(matchLine(['lime-juice'], 'margarita', 'lime-juice')).toEqual({
				ingredientId: 'lime-juice',
				filledBy: 'lime-juice',
				via: null,
			});
		});

		it('fills a line with a variant of its ingredient', () => {
			expect(matchLine(['old-tom-gin'], 'gin-and-tom', 'gin')).toMatchObject({
				filledBy: 'old-tom-gin',
				via: 'instead',
			});
		});

		it('never fills a line with the parent of its ingredient', () => {
			expect(match(['tequila', 'triple-sec', 'lime-juice'], 'margarita').missing).toEqual([
				'tequila-blanco',
			]);
		});

		it('never fills a line with a sibling of its ingredient', () => {
			expect(match(['rye-whiskey', 'lemon-juice', 'simple-syrup'], 'whiskey-sour').missing).toEqual(
				['bourbon-whiskey'],
			);
		});

		it('fills a line with a group mate', () => {
			expect(matchLine(['tequila-reposado'], 'margarita', 'tequila-blanco')).toMatchObject({
				filledBy: 'tequila-reposado',
				via: 'instead',
			});
		});

		it('keeps a group from reaching through its members’ parent', () => {
			expect(match(['tequila-anejo', 'triple-sec', 'lime-juice'], 'margarita').missing).toEqual([
				'tequila-blanco',
			]);
		});

		it('fills a line with something made from a bottle', () => {
			expect(matchLine(['lime'], 'margarita', 'lime-juice')).toMatchObject({
				filledBy: 'lime',
				via: 'make',
			});
		});

		it('fills a line with a recipe substitute', () => {
			expect(matchLine(['rye-whiskey'], 'boulevardier', 'bourbon-whiskey')).toMatchObject({
				filledBy: 'rye-whiskey',
				via: 'substitute',
			});
		});

		it('chains swaps: a make, then its parent', () => {
			expect(matchLine(['lime'], 'curacao-sour', 'citrus-juice')).toMatchObject({
				filledBy: 'lime',
				via: 'instead',
			});
		});

		it('prefers the bottle itself over a stand-in', () => {
			expect(matchLine(['lime', 'lime-juice'], 'margarita', 'lime-juice')).toMatchObject({
				filledBy: 'lime-juice',
				via: null,
			});
		});

		it('lets one bottle fill two lines', () => {
			expect(match(['old-tom-gin'], 'gin-and-tom').missing).toEqual([]);
		});

		it('never fills an exactly specified line with a variant', () => {
			expect(match(['mezcal-espadin', 'lime-juice'], 'field-trip').missing).toEqual(['mezcal']);
		});

		it('leaves a missing line unfilled', () => {
			expect(matchLine([], 'margarita', 'lime-juice')).toEqual({
				ingredientId: 'lime-juice',
				filledBy: null,
				via: null,
			});
		});
	});
});

describe('bucketMatches', () => {
	const SHELF = new Set(['tequila-blanco', 'triple-sec', 'lime-juice']);

	function bucketOf(cocktailId: string) {
		const buckets = bucketMatches(matchCocktails(catalogueFixture, SHELF));

		const has = (matches: { cocktailId: string }[]) =>
			matches.some((candidate) => candidate.cocktailId === cocktailId);

		if (has(buckets.ready)) return 'ready';

		return ([1, 2, 3, 4] as const).find((n) => has(buckets.away[n])) ?? 'hidden';
	}

	it('puts a cocktail missing nothing in ready', () => {
		expect(bucketOf('margarita')).toBe('ready');
	});

	it.each([
		['field-trip', 1],
		['daiquiri', 2],
		['boulevardier', 3],
		['whiskey-sour', 3],
	] as const)('puts %s, missing %i, in that bucket', (cocktailId, missing) => {
		expect(bucketOf(cocktailId)).toBe(missing);
	});

	it('puts a cocktail missing exactly 4 in the last bucket', () => {
		const shelf = new Set(['gin']);
		const buckets = bucketMatches(matchCocktails(catalogueFixture, shelf));

		expect(buckets.away[4].map((found) => found.cocktailId)).toContain('five-away');
	});

	it('puts a cocktail missing more than 4 in the last bucket', () => {
		expect(bucketOf('five-away')).toBe(4);
	});
});

// A card says what stands in: "Lime juice from Lime", "Old Tom Gin instead of Gin".
describe('listStandIns', () => {
	it('lists the lines a stand-in fills, not those a bottle fills itself', () => {
		expect(listStandIns(match(['light-rum', 'lime', 'sugar'], 'daiquiri').lines)).toEqual([
			{
				ingredientId: 'lime-juice',
				filledBy: 'lime',
				via: 'make',
			},
			{
				ingredientId: 'simple-syrup',
				filledBy: 'sugar',
				via: 'make',
			},
		]);
	});

	it('names a stand-in once however many lines it fills', () => {
		expect(listStandIns(match(['lime'], 'double-lime').lines)).toEqual([
			{
				ingredientId: 'lime-juice',
				filledBy: 'lime',
				via: 'make',
			},
		]);
	});
});

describe('expandShelf', () => {
	it('lets Dark Crème de Cacao stand in for White, which tastes the same', () => {
		const bottleById = expandShelf(catalogueFixture.ingredients, new Set(['creme-de-cacao-dark']));

		expect(bottleById.get('creme-de-cacao-white')).toBe('creme-de-cacao-dark');
	});
});
