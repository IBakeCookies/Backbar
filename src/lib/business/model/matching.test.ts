/* Given the bottles on a user's shelf, every cocktail is ready now, 1 to 4
   distinct ingredients away, or hidden; and each recipe line says what fills
   it: the bottle itself, a stand-in ("Triple Sec instead of Cointreau"), a
   recipe substitute, or something made from a bottle ("from Lime"). The
   `/shelf` list knows which entries are only headings and how often recipes
   name each one.

   Tests: src/lib/business/model/matching.test.ts (this file),
     src/lib/business/model/shelf-tree.test.ts; both arrange from
     src/lib/business/model/catalogue.fixture.ts.
   Pins: none.
   Out of scope:
   - Stores, the catalogue loader and any page: they come with the UI.
   - Unlock ranking and similar cocktails (BACKLOG.md, Release 2).
   - Dislikes dropping cocktails out (Release 3).
   - Search and the With/Without/strength filters
     (business/model/cocktail-filter.test.ts).
   Read before building:
   - BACKLOG.md, Release 1, "Matching rules" and the `/shelf` list item: the
     exact group and makes ids live there, not in this file.
   - src/lib/data/catalogue/import-catalogue.test.ts: the catalogue's field
     names. Type the model's parameters from the catalogue type that slice
     defines, narrowed to the fields used (ingredients' `id` and `parentId`;
     cocktails' `id` and `lines`; lines' `ingredientId`, `isOptional`,
     `isSpecified`, `substituteIds`), so this fixture type-checks against it.
   - src/lib/business/AGENTS.md, "Models": pure functions, no storage.
   Decisions:
   - `matchCocktails(catalogue, shelf: ReadonlySet<string>)` returns one
     match per cocktail: `{ cocktailId, missing, lines }`. `missing` holds
     distinct ingredient ids in recipe order. Each line is
     `{ ingredientId, filledBy, via }`: `filledBy` is the shelf bottle that
     fills it (null when missing or optional and absent); `via` is null when
     the bottle is the line's own ingredient, 'make' when the line is made
     straight from the bottle, 'substitute' for a recipe substitute, and
     'instead' for any other route through the chain.
   - `bucketMatches(matches)` returns `{ ready, away }`, where `away[n]` holds
     the matches missing exactly n for n in 1–4. A match missing more is in
     neither.
   - The expansion (makes, then parents, then group mates, repeated until
     nothing is added) is one exported function, which shelf-tree.ts reuses
     to decide what ticking a node could fill. It records, for every id it
     reaches, the shelf bottle it came from; the bottle itself wins over any
     route.
   - A ticked parent never fills a line naming its variant (the user,
     02:30 on 2026-12-02, on Fable's advice: the reverse let Bitters fill
     Peychaud's and Amaro fill Fernet). Rejected: the direct-parent
     exception planned earlier that night.
   - An `isSpecified` line takes no variant (BACKLOG.md). Nothing else is
     decided for it, and upstream's only such line (Field Trip's mezcal) has
     no group mate or make, so build nothing more for it.
   - `water` is never missing and never needs a bottle; nothing else is
     assumed.
   - The tree: roots are the parentless ingredients, children nest under
     `parentId`. Siblings sort by how many recipe lines name exactly them,
     most first, ties by id. Optional lines count in both the line count and
     "could fill". A node is a heading when the expansion of that node alone
     reaches no id that any recipe line names, as its ingredient or as a
     substitute. */

import { describe, expect, it } from 'vitest';
import { catalogueFixture } from '#lib/business/model/catalogue.fixture.ts';
import { bucketMatches, matchCocktails } from '#lib/business/model/matching.ts';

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

	it('hides a cocktail missing more than 4', () => {
		expect(bucketOf('five-away')).toBe('hidden');
	});
});
