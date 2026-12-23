/* A bar stored, imported or last exported may name what the catalogue no longer
   has. What it resolves to names only bottles and cocktails that are there. */

import { describe, expect, it } from 'vitest';
import { resolveBar } from '#lib/business/model/bar.ts';

const CATALOGUE = {
	ingredients: [
		{
			id: 'gin',
			strength: 40,
		},
		{
			id: 'campari',
			strength: 25,
		},
	],
	cocktails: [
		{
			id: 'negroni',
		},
	],
};

const SOUR = {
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

/** A rating, note, pick and made entry on the cocktail. */
function given(cocktailId: string) {
	return {
		ratings: [
			{
				cocktailId,
				rating: 'like',
			},
		],
		notes: [
			{
				cocktailId,
				note: 'Less lime.',
			},
		],
		party: [
			{
				cocktailId,
				servings: 3,
			},
		],
		madeLog: [
			{
				id: 'made-1',
				cocktailId,
				madeAt: 1_765_000_000_000,
			},
		],
	};
}

describe('resolveBar', () => {
	it('keeps the ticks and the running-low marks apart', () => {
		const bar = resolveBar(
			{
				shelf: ['gin', 'retired-bitters'],
				runningLow: ['campari', 'retired-bitters'],
			},
			CATALOGUE,
		);

		expect(bar.shelf).toEqual(['gin']);
		expect(bar.runningLow).toEqual(['campari']);
	});

	it('keeps what is said of an own cocktail in the same bar', () => {
		const bar = resolveBar(
			{
				...given('own-sour'),
				ownCocktails: [SOUR],
			},
			CATALOGUE,
		);

		expect(bar.ownCocktails.map((cocktail) => cocktail.id)).toEqual(['own-sour']);
		expect([...bar.ratings]).toEqual([['own-sour', 'like']]);
		expect([...bar.notes]).toEqual([['own-sour', 'Less lime.']]);
		expect([...bar.party]).toEqual([['own-sour', 3]]);
		expect(bar.madeLog.map((entry) => entry.cocktailId)).toEqual(['own-sour']);
	});

	it('drops what is said of a cocktail neither has', () => {
		const bar = resolveBar(given('retired-sour'), CATALOGUE);

		expect([...bar.ratings, ...bar.notes, ...bar.party, ...bar.madeLog]).toEqual([]);
	});

	it('is an empty bar when nothing is given', () => {
		expect(resolveBar({}, CATALOGUE)).toEqual({
			shelf: [],
			ratings: new Map(),
			ownCocktails: [],
			notes: new Map(),
			party: new Map(),
			madeLog: [],
			runningLow: [],
		});
	});
});
