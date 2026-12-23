/* A cocktail the user adds is saved as they entered it and read back as a
   recipe like the catalogue's (src/lib/data/AGENTS.md, R4). Its strength is
   worked out from its bottles as upstream's is: the alcohol in its ml lines
   over their volume, watered down by the method's melt. */

import type { RecipeLine } from '#lib/data/type/catalogue.ts';
import { describe, expect, it } from 'vitest';
import upstream from '#lib/data/catalogue/catalogue.json';
import { traceAncestors } from '#lib/business/utils/reach.ts';
import { estimateAbv, resolveOwnCocktails } from '#lib/business/model/own-cocktail.ts';

const INGREDIENT_BY_ID = new Map(
	upstream.ingredients.map((ingredient) => [ingredient.id, ingredient]),
);

const ML = {
	en: 'ml',
	de: 'ml',
};

const SHAKE = {
	en: 'Shake',
	de: 'Shaken',
};

function line(ingredientId: string, amount: number, unit = ML): RecipeLine {
	return {
		ingredientId,
		amount,
		amountMax: null,
		unit,
		isOptional: false,
		isSpecified: false,
		substituteIds: [],
		note: null,
	};
}

// Gin is 40 %: 60 ml of 90, shaken, is 21.3 %.
const SAVED = {
	id: '0b5a4c1e-6f0e-4f43-9a52-2f1d8c7e3b10',
	name: 'Backbar Sour',
	method: SHAKE,
	instructions: 'Shake hard with ice and strain into a coupe.',
	lines: [
		{
			ingredientId: 'gin',
			amount: 60,
			unit: ML,
			isOptional: false,
		},
		{
			ingredientId: 'lemon-juice',
			amount: 30,
			unit: ML,
			isOptional: false,
		},
	],
};

const READ = {
	id: SAVED.id,
	name: 'Backbar Sour',
	abv: expect.closeTo(21.33, 2) as number,
	tags: [],
	glass: null,
	method: SHAKE,
	garnish: null,
	instructions: SAVED.instructions,
	description: null,
	photo: null,
	lines: [line('gin', 60), line('lemon-juice', 30)],
};

const ALCOHOLIC_FAMILY_IDS = new Set([
	'spirits',
	'liqueurs',
	'creme-de',
	'aperitif',
	'fortified-wine',
	'bitters',
	'wines',
	'beer',
]);

describe('estimateAbv', () => {
	// The weekly data update fails here when upstream adds a bottle without its strength: give it one in override.json.
	it('has a strength for every bottle of an alcoholic family, and for a family a recipe names', () => {
		const namedIds = new Set(
			upstream.cocktails.flatMap(({ lines }) => lines.map(({ ingredientId }) => ingredientId)),
		);

		const weak = upstream.ingredients.filter(
			({ id, parentId, strength }) =>
				strength === 0 &&
				(parentId !== null || namedIds.has(id)) &&
				!ALCOHOLIC_FAMILY_IDS.isDisjointFrom(traceAncestors([id], INGREDIENT_BY_ID)),
		);

		expect(weak.map(({ id }) => id)).toEqual([]);
	});

	it('matches upstream on every recipe measured in ml', () => {
		const measured = upstream.cocktails.filter(
			(cocktail) =>
				// Upstream stores 22.65 % for it; its own lines give 25.87 %.
				cocktail.id !== 'pistachio-martini' &&
				cocktail.abv !== null &&
				cocktail.method !== null &&
				cocktail.lines.every((recipeLine) => recipeLine.unit.en === 'ml'),
		);

		const missed = measured.filter(
			(cocktail) => Math.abs(estimateAbv(cocktail, INGREDIENT_BY_ID)! - cocktail.abv!) >= 0.005,
		);

		expect(missed.map((cocktail) => cocktail.id)).toEqual([]);
	});

	it('leaves a line in dashes out', () => {
		const lines = [line('gin', 60), line('lemon-juice', 30)];

		const withBitters = {
			method: SHAKE,
			lines: [
				...lines,
				line('angostura-aromatic-bitters', 2, {
					en: 'dash',
					de: 'Spritzer',
				}),
			],
		};

		expect(estimateAbv(withBitters, INGREDIENT_BY_ID)).toBe(
			estimateAbv(
				{
					method: SHAKE,
					lines,
				},
				INGREDIENT_BY_ID,
			),
		);
	});

	it('is unknown for a drink topped up', () => {
		const topped = {
			method: SHAKE,
			lines: [
				line('gin', 50),
				line('tonic', 1, {
					en: 'top-up',
					de: 'Auffüllen',
				}),
			],
		};

		expect(estimateAbv(topped, INGREDIENT_BY_ID)).toBeNull();
	});

	it('is unknown with no line in ml', () => {
		const dashes = {
			method: SHAKE,
			lines: [
				line('angostura-aromatic-bitters', 2, {
					en: 'dash',
					de: 'Spritzer',
				}),
			],
		};

		expect(estimateAbv(dashes, INGREDIENT_BY_ID)).toBeNull();
	});
});

describe('resolveOwnCocktails', () => {
	it('reads a saved cocktail as a recipe', () => {
		expect(resolveOwnCocktails([SAVED], INGREDIENT_BY_ID)).toEqual([READ]);
	});

	it('drops a cocktail naming an ingredient the catalogue no longer has', () => {
		const retired = {
			...SAVED,
			id: 'b1c9e0a2-0d4b-4b55-8f0c-6a7e2d9f4c21',
			lines: [
				...SAVED.lines,
				{
					ingredientId: 'retired-bitters',
					amount: 2,
					unit: ML,
					isOptional: false,
				},
			],
		};

		expect(resolveOwnCocktails([SAVED, retired], INGREDIENT_BY_ID)).toEqual([READ]);
	});

	it('drops an entry that is not a saved cocktail', () => {
		const [gin] = SAVED.lines;

		expect(
			resolveOwnCocktails(
				[
					SAVED,
					null,
					'Backbar Sour',
					{
						...SAVED,
						id: 3,
					},
					{
						...SAVED,
						method: 'Shake',
					},
					{
						...SAVED,
						lines: [],
					},
					{
						...SAVED,
						lines: [
							{
								...gin,
								amount: '60',
							},
						],
					},
					{
						...SAVED,
						lines: [
							{
								...gin,
								unit: 'ml',
							},
						],
					},
				],
				INGREDIENT_BY_ID,
			),
		).toEqual([READ]);
	});

	it('reads no cocktails from what is not a list', () => {
		expect(resolveOwnCocktails(undefined, INGREDIENT_BY_ID)).toEqual([]);
	});
});
