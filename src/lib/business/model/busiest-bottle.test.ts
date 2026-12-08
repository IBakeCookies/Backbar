/* Home's Busiest bottles: how many of the ready cocktails each bottle on the
   shelf goes into. */

import { describe, expect, it } from 'vitest';
import { rankBusiestBottles } from '#lib/business/model/busiest-bottle.ts';

type Line = ReturnType<typeof optional>;

function optional(ingredientId: string) {
	return {
		ingredientId,
		isOptional: true,
		isSpecified: false,
		substituteIds: [],
	};
}

function required(ingredientId: string): Line {
	return {
		...optional(ingredientId),
		isOptional: false,
	};
}

/** A catalogue of top-level ingredients but those `parentIdById` names; a plain id is a required line. */
function buildCatalogue(
	recipes: Record<string, (string | Line)[]>,
	parentIdById: Record<string, string> = {},
) {
	const cocktails = Object.entries(recipes).map(([id, lines]) => ({
		id,
		lines: lines.map((entry) => (typeof entry === 'string' ? required(entry) : entry)),
	}));

	const ingredientIds = new Set([
		...cocktails.flatMap((cocktail) => cocktail.lines.map((line) => line.ingredientId)),
		...Object.keys(parentIdById),
	]);

	return {
		ingredients: [...ingredientIds].map((id) => ({
			id,
			parentId: parentIdById[id] ?? null,
		})),
		cocktails,
	};
}

function rankIds(catalogue: ReturnType<typeof buildCatalogue>, shelf: string[]) {
	return rankBusiestBottles(catalogue, new Set(shelf)).map((row) => row.ingredientId);
}

describe('rankBusiestBottles', () => {
	it('counts the ready cocktails each bottle goes into, most first', () => {
		const catalogue = buildCatalogue({
			gimlet: ['gin', 'lime-juice'],
			'gin-neat': ['gin'],
		});

		expect(rankBusiestBottles(catalogue, new Set(['gin', 'lime-juice']))).toEqual([
			{
				ingredientId: 'gin',
				cocktailCount: 2,
			},
			{
				ingredientId: 'lime-juice',
				cocktailCount: 1,
			},
		]);
	});

	it('counts a bottle once in a cocktail that names it twice', () => {
		const catalogue = buildCatalogue({
			'gin-twice': ['gin', 'gin'],
		});

		expect(rankBusiestBottles(catalogue, new Set(['gin']))).toEqual([
			{
				ingredientId: 'gin',
				cocktailCount: 1,
			},
		]);
	});

	it('credits the bottle on the shelf, not the one the recipe names', () => {
		const catalogue = buildCatalogue(
			{
				'gin-neat': ['gin'],
			},
			{
				'old-tom-gin': 'gin',
			},
		);

		expect(rankIds(catalogue, ['old-tom-gin'])).toEqual(['old-tom-gin']);
	});

	it('leaves out a cocktail that is not ready', () => {
		const catalogue = buildCatalogue({
			gimlet: ['gin', 'lime-juice'],
			'gin-neat': ['gin'],
		});

		expect(rankBusiestBottles(catalogue, new Set(['gin']))).toEqual([
			{
				ingredientId: 'gin',
				cocktailCount: 1,
			},
		]);
	});

	it('leaves out a bottle that only fills an optional line', () => {
		const catalogue = buildCatalogue({
			'gin-neat': ['gin', optional('angostura-aromatic-bitters')],
		});

		expect(rankIds(catalogue, ['gin', 'angostura-aromatic-bitters'])).toEqual(['gin']);
	});

	it('keeps the five busiest bottles', () => {
		// Listed last, so keeping the first five found would drop the busiest.
		const catalogue = buildCatalogue({
			'aquavit-neat': ['aquavit'],
			'brandy-neat': ['brandy'],
			'cognac-neat': ['cognac'],
			'dry-gin-neat': ['dry-gin'],
			'everclear-neat': ['everclear'],
			'zubrowka-neat': ['zubrowka'],
			'zubrowka-rocks': ['zubrowka'],
		});

		const shelf = ['zubrowka', 'aquavit', 'brandy', 'cognac', 'dry-gin', 'everclear'];

		expect(rankIds(catalogue, shelf)).toEqual([
			'zubrowka',
			'aquavit',
			'brandy',
			'cognac',
			'dry-gin',
		]);
	});

	it('breaks a tie by ingredient id', () => {
		const catalogue = buildCatalogue({
			'vodka-neat': ['vodka'],
			'aquavit-neat': ['aquavit'],
		});

		expect(rankIds(catalogue, ['vodka', 'aquavit'])).toEqual(['aquavit', 'vodka']);
	});

	it('is empty with no cocktail ready', () => {
		const catalogue = buildCatalogue({
			gimlet: ['gin', 'lime-juice'],
		});

		expect(rankBusiestBottles(catalogue, new Set(['gin']))).toEqual([]);
	});
});
