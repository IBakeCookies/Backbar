/* Home's Buy next: the bottles one purchase away from more ready cocktails. */

import { describe, expect, it } from 'vitest';
import { catalogueFixture } from '#lib/business/model/catalogue.fixture.ts';
import { rankUnlocks } from '#lib/business/model/unlock-ranking.ts';

function line(ingredientId: string) {
	return {
		ingredientId,
		isOptional: false,
		isSpecified: false,
		substituteIds: [],
	};
}

/** A catalogue of top-level ingredients but those `parentIdById` names; a cocktail's name is its id. */
function buildCatalogue(
	recipes: Record<string, string[]>,
	parentIdById: Record<string, string> = {},
) {
	const ingredientIds = new Set([
		...Object.values(recipes).flat(),
		...Object.keys(parentIdById),
		...Object.values(parentIdById),
	]);

	return {
		ingredients: [...ingredientIds].map((id) => ({
			id,
			parentId: parentIdById[id] ?? null,
		})),
		cocktails: Object.entries(recipes).map(([id, ingredientIdsOfRecipe]) => ({
			id,
			name: id,
			lines: ingredientIdsOfRecipe.map(line),
		})),
	};
}

function rankIds(catalogue: Parameters<typeof rankUnlocks>[0], shelf: string[] = []) {
	return rankUnlocks(catalogue, new Set(shelf)).map((row) => row.ingredientIds);
}

/** The ranking on an empty shelf, with the cocktails `dislikedIds` names disliked. */
function rankWithDisliked(recipes: Record<string, string[]>, dislikedIds: string[]) {
	return rankUnlocks(buildCatalogue(recipes), new Set(), new Set(dislikedIds));
}

describe('rankUnlocks', () => {
	it('ranks bottles by how many cocktails each makes ready', () => {
		const catalogue = buildCatalogue({
			'rum-neat': ['rum'],
			'vodka-neat': ['vodka'],
			'vodka-rocks': ['vodka'],
		});

		expect(rankIds(catalogue)).toEqual([['vodka'], ['rum']]);
	});

	it('breaks a tie by how many more cocktails a bottle brings one step closer', () => {
		// Vodka brings Vodka Lime closer; rum brings nothing closer.
		const catalogue = buildCatalogue({
			'rum-neat': ['rum'],
			'vodka-neat': ['vodka'],
			'vodka-lime': ['vodka', 'lime'],
		});

		expect(rankIds(catalogue)).toEqual([['vodka'], ['rum']]);
	});

	it('breaks an even tie by id', () => {
		const catalogue = buildCatalogue({
			'vodka-neat': ['vodka'],
			'rum-neat': ['rum'],
		});

		expect(rankIds(catalogue)).toEqual([['rum'], ['vodka']]);
	});

	it('ranks a variant above its parent when it makes more cocktails ready', () => {
		// Old Tom Gin fills both of Gin and Tom's lines; Gin fills only its own.
		const catalogue = buildCatalogue(
			{
				martini: ['gin'],
				'gin-and-tom': ['gin', 'old-tom-gin'],
			},
			{
				'old-tom-gin': 'gin',
			},
		);

		expect(rankIds(catalogue)).toEqual([['old-tom-gin'], ['gin']]);
	});

	it('puts bottles that make the same cocktails ready in one row', () => {
		// Any of the four makes Mai-Tai and Curaçao Sour ready; the fixture lists them out of id order.
		const rows = rankIds(catalogueFixture, ['light-rum', 'lime-juice']);

		expect(rows.find((ids) => ids.includes('cointreau'))).toEqual([
			'cointreau',
			'dry-curacao',
			'orange-curacao',
			'triple-sec',
		]);
	});

	it('lists a row by how many more cocktails each bottle brings closer', () => {
		// Both make Martini ready; only Old Tom Gin brings Tom Collins closer.
		const catalogue = buildCatalogue(
			{
				martini: ['gin'],
				'tom-collins': ['old-tom-gin', 'lemon-juice'],
			},
			{
				'old-tom-gin': 'gin',
			},
		);

		expect(rankIds(catalogue)).toEqual([['old-tom-gin', 'gin']]);
	});

	it("counts a row's cocktails brought closer by its top bottle", () => {
		const catalogue = buildCatalogue(
			{
				martini: ['gin'],
				'tom-collins': ['old-tom-gin', 'lemon-juice'],
			},
			{
				'old-tom-gin': 'gin',
			},
		);

		expect(rankUnlocks(catalogue, new Set())[0].closerCount).toBe(1);
	});

	it('lists the cocktails a bottle makes ready by name', () => {
		// Campari makes Reno and Écume Sour ready; by id, Reno would come first.
		const campari = rankUnlocks(catalogueFixture, new Set(['sweet-vermouth'])).find((row) =>
			row.ingredientIds.includes('campari'),
		);

		expect(campari?.readyIds).toEqual(['z-ecume-sour', 'reno']);
	});

	it('is empty when no bottle makes a cocktail ready', () => {
		const catalogue = buildCatalogue({
			americano: ['campari', 'sweet-vermouth', 'club-soda'],
		});

		expect(rankUnlocks(catalogue, new Set())).toEqual([]);
	});

	it('keeps the top six', () => {
		const catalogue = buildCatalogue({
			'one-neat': ['one'],
			'two-neat': ['two'],
			'three-neat': ['three'],
			'four-neat': ['four'],
			'five-neat': ['five'],
			'six-neat': ['six'],
			'seven-neat': ['seven'],
		});

		expect(rankUnlocks(catalogue, new Set())).toHaveLength(6);
	});
});

describe('rankUnlocks, with cocktails you dislike', () => {
	it('ranks a bottle by the cocktails it makes ready that you do not dislike', () => {
		// Rum makes three ready, two of them disliked; Vodka makes two.
		const rows = rankWithDisliked(
			{
				'rum-neat': ['rum'],
				'rum-rocks': ['rum'],
				'rum-up': ['rum'],
				'vodka-neat': ['vodka'],
				'vodka-rocks': ['vodka'],
			},
			['rum-neat', 'rum-rocks'],
		);

		expect(rows.map((row) => row.ingredientIds)).toEqual([['vodka'], ['rum']]);
	});

	it('puts a bottle that makes only disliked cocktails ready after the rest', () => {
		const rows = rankWithDisliked(
			{
				'rum-neat': ['rum'],
				'rum-rocks': ['rum'],
				'vodka-neat': ['vodka'],
			},
			['rum-neat', 'rum-rocks'],
		);

		expect(rows.map((row) => row.ingredientIds)).toEqual([['vodka'], ['rum']]);
	});

	it('breaks a tie by the disliked cocktails a bottle also makes ready, before those it brings closer', () => {
		// Each makes one you do not dislike ready; only Vodka brings Vodka Lime closer.
		const rows = rankWithDisliked(
			{
				'rum-neat': ['rum'],
				'rum-rocks': ['rum'],
				'vodka-neat': ['vodka'],
				'vodka-lime': ['vodka', 'lime'],
			},
			['rum-rocks'],
		);

		expect(rows.map((row) => row.ingredientIds)).toEqual([['rum'], ['vodka']]);
	});

	it('lists the disliked cocktails a bottle makes ready apart from the others', () => {
		const [row] = rankWithDisliked(
			{
				'rum-neat': ['rum'],
				'rum-rocks': ['rum'],
			},
			['rum-neat'],
		);

		expect(row).toMatchObject({
			readyIds: ['rum-rocks'],
			dislikedReadyIds: ['rum-neat'],
		});
	});

	it('keeps apart bottles that make different disliked cocktails ready', () => {
		// Neither makes one you do not dislike ready.
		const rows = rankWithDisliked(
			{
				'rum-neat': ['rum'],
				'vodka-neat': ['vodka'],
			},
			['rum-neat', 'vodka-neat'],
		);

		expect(rows.map((row) => row.ingredientIds)).toEqual([['rum'], ['vodka']]);
	});
});
