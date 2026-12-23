/* How many things in the bar differ from the bar last exported: the count the
   export reminder shows (the flow: e2e/bar-backup.e2e.ts, "Export reminder"). */

import type { MadeEntry } from '#lib/data/type/made-entry.ts';
import type { OwnCocktail } from '#lib/data/type/own-cocktail.ts';
import type { Rating } from '#lib/data/type/rating.ts';
import { describe, expect, it } from 'vitest';
import { countBarChanges } from '#lib/business/model/bar-change.ts';

const SOUR: OwnCocktail = {
	id: 'own-sour',
	name: 'House sour',
	instructions: 'Shake.',
	method: {
		en: 'Shake',
		de: 'Shaken',
	},
	lines: [
		{
			ingredientId: 'gin',
			amount: 45,
			unit: {
				en: 'ml',
				de: 'ml',
			},
			isOptional: false,
		},
	],
};

const MADE: MadeEntry = {
	id: 'made-1',
	cocktailId: 'gimlet',
	madeAt: 1_765_000_000_000,
};

/** An empty bar with the given parts. */
function bar(
	parts: Partial<{
		shelf: string[];
		ratings: Map<string, Rating>;
		ownCocktails: OwnCocktail[];
		notes: Map<string, string>;
		party: Map<string, number>;
		madeLog: MadeEntry[];
		runningLow: string[];
	}> = {},
) {
	return {
		shelf: [],
		ratings: new Map<string, Rating>(),
		ownCocktails: [],
		notes: new Map<string, string>(),
		party: new Map<string, number>(),
		madeLog: [],
		runningLow: [],
		...parts,
	};
}

describe('countBarChanges', () => {
	it('counts nothing for the bar as it was exported', () => {
		const exported = bar({
			shelf: ['gin'],
			ratings: new Map([['gimlet', 'like']]),
			ownCocktails: [SOUR],
			notes: new Map([['gimlet', 'Less syrup']]),
			party: new Map([['gimlet', 2]]),
			madeLog: [MADE],
			runningLow: ['gin'],
		});

		expect(countBarChanges(exported, structuredClone(exported))).toBe(0);
	});

	it('counts each bottle ticked since', () => {
		expect(
			countBarChanges(
				bar({
					shelf: ['gin'],
				}),
				bar({
					shelf: ['gin', 'vodka', 'campari'],
				}),
			),
		).toBe(2);
	});

	it('counts each bottle unticked since', () => {
		expect(
			countBarChanges(
				bar({
					shelf: ['gin', 'vodka'],
				}),
				bar(),
			),
		).toBe(2);
	});

	it('counts a rating switched from Like to Dislike once', () => {
		expect(
			countBarChanges(
				bar({
					ratings: new Map([['gimlet', 'like']]),
				}),
				bar({
					ratings: new Map([['gimlet', 'dislike']]),
				}),
			),
		).toBe(1);
	});

	it('counts a note edited since once', () => {
		expect(
			countBarChanges(
				bar({
					notes: new Map([['gimlet', 'Less syrup']]),
				}),
				bar({
					notes: new Map([['gimlet', 'Less syrup, more lime']]),
				}),
			),
		).toBe(1);
	});

	it('counts a party pick whose servings changed once', () => {
		expect(
			countBarChanges(
				bar({
					party: new Map([['gimlet', 2]]),
				}),
				bar({
					party: new Map([['gimlet', 4]]),
				}),
			),
		).toBe(1);
	});

	it('counts an own cocktail edited since once', () => {
		expect(
			countBarChanges(
				bar({
					ownCocktails: [SOUR],
				}),
				bar({
					ownCocktails: [
						{
							...SOUR,
							instructions: 'Shake hard.',
						},
					],
				}),
			),
		).toBe(1);
	});

	it('counts each I made it logged since', () => {
		expect(
			countBarChanges(
				bar(),
				bar({
					madeLog: [
						MADE,
						{
							...MADE,
							id: 'made-2',
						},
					],
				}),
			),
		).toBe(2);
	});

	it('counts each bottle marked as running low, or no longer, since', () => {
		expect(
			countBarChanges(
				bar({
					runningLow: ['gin', 'vodka'],
				}),
				bar({
					runningLow: ['gin', 'campari'],
				}),
			),
		).toBe(2);
	});

	it('adds up changes of every kind', () => {
		expect(
			countBarChanges(
				bar(),
				bar({
					shelf: ['gin'],
					ratings: new Map([['gimlet', 'like']]),
					ownCocktails: [SOUR],
					notes: new Map([['gimlet', 'Less syrup']]),
					party: new Map([['gimlet', 2]]),
					madeLog: [MADE],
					runningLow: ['gin'],
				}),
			),
		).toBe(7);
	});
});
