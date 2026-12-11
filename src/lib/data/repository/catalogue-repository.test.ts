/* The catalogue the app reads: Bar Assistant's, plus our own Advocaat and the
   three cocktails that use it. */

import { describe, expect, it } from 'vitest';
import { $readCatalogue } from '#lib/data/repository/catalogue-repository.ts';

const catalogue = await $readCatalogue({
	withPhotos: true,
});

const ingredientIds = new Set(catalogue.ingredients.map((ingredient) => ingredient.id));

describe('$readCatalogue', () => {
	it('has Advocaat, which upstream lacks', () => {
		expect(ingredientIds).toContain('advocaat');
	});

	it.each([
		['snowball', ['advocaat', 'lime-juice', 'lemon-soda']],
		['fluffy-duck', ['gin', 'advocaat', 'cointreau', 'orange-juice', 'club-soda']],
		['bombardino', ['advocaat', 'brandy', 'cream']],
	])('has our own %s, with the lines its recipe names', (cocktailId, lineIds) => {
		const cocktail = catalogue.cocktails.find((candidate) => candidate.id === cocktailId);

		expect(cocktail?.lines.map((line) => line.ingredientId)).toEqual(lineIds);
	});

	it('reads Espresso Martini’s espresso in shots, not upstream’s “strong”', () => {
		const espresso = catalogue.cocktails
			.find((cocktail) => cocktail.id === 'espresso-martini')
			?.lines.find((line) => line.ingredientId === 'espresso');

		expect(espresso).toMatchObject({
			unit: {
				en: 'shot',
				de: 'Shot',
			},
			unitPlural: {
				en: 'shots',
				de: 'Shots',
			},
		});
	});

	it.each(['cocktails', 'ingredients'] as const)('uses each id once in %s', (kind) => {
		const ids = catalogue[kind].map((item) => item.id);

		expect(ids.length - new Set(ids).size).toBe(0);
	});

	it('names only ingredients it has', () => {
		const namedIds = catalogue.cocktails.flatMap((cocktail) =>
			cocktail.lines.flatMap((line) => [line.ingredientId, ...line.substituteIds]),
		);

		expect(namedIds.filter((id) => !ingredientIds.has(id))).toEqual([]);
	});

	it('gives every ingredient a parent it has', () => {
		const parentIds = catalogue.ingredients.flatMap((ingredient) => ingredient.parentId ?? []);

		expect(parentIds.filter((id) => !ingredientIds.has(id))).toEqual([]);
	});
});

/* A build shows no Bar Assistant photos, so the public site shows the glass
   instead: their credits are not licences. The dev server keeps them. */
describe('photos', () => {
	it('a public build reads every cocktail with no photo', async () => {
		const { cocktails } = await $readCatalogue({
			withPhotos: false,
		});

		expect(cocktails.filter((cocktail) => cocktail.photo !== null).length).toBe(0);
	});

	it('a local build keeps Margarita’s photo, with its credit', async () => {
		const { cocktails } = await $readCatalogue({
			withPhotos: true,
		});

		expect(cocktails.find((cocktail) => cocktail.id === 'margarita')?.photo?.credit).toBe('Punch');
	});
});
