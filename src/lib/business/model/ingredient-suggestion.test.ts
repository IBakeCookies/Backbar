/* The With and Without filters and an own cocktail's lines offer ingredients
   for what is typed: by English or German name, the one called exactly that
   first, then a name that starts with it, then by how many recipe lines name
   it. */

import { describe, expect, it } from 'vitest';
import { suggestIngredients } from '#lib/business/model/ingredient-suggestion.ts';

function ingredient(id: string, en: string, de: string, parentId: string | null = null) {
	return {
		id,
		parentId,
		name: {
			en,
			de,
		},
	};
}

const CATALOGUE = {
	ingredients: [
		ingredient('dark-rum', 'Dark Rum', 'Dunkler Rum', 'rum'),
		ingredient('light-rum', 'Light Rum', 'Weißer Rum', 'rum'),
		ingredient('rum', 'Rum', 'Rum'),
		ingredient('lemon-juice', 'Lemon juice', 'Zitronensaft'),
	],
	cocktails: [
		{
			lines: [
				{
					ingredientId: 'light-rum',
				},
				{
					ingredientId: 'lemon-juice',
				},
			],
		},
	],
};

function suggestIds(query: string, excludedIds: string[] = []) {
	return suggestIngredients(CATALOGUE, query, excludedIds).map(({ id }) => id);
}

describe('suggestIngredients', () => {
	it('puts a name that starts with the query first, then the most used', () => {
		expect(suggestIds('ru')).toEqual(['rum', 'light-rum', 'dark-rum']);
	});

	// No recipe names the kind itself, and six variants would fill the list.
	it('puts the ingredient called exactly that before all its variants', () => {
		const variants = ['Banane', 'Cacao', 'Cassis', 'Menthe', 'Noyaux', 'Violette'].map((name) =>
			ingredient(name, `Crème de ${name}`, `Crème de ${name}`, 'creme-de'),
		);

		const catalogue = {
			ingredients: [...variants, ingredient('creme-de', 'Crème de', 'Crème de')],
			cocktails: [
				{
					lines: variants.map(({ id }) => ({
						ingredientId: id,
					})),
				},
			],
		};

		expect(suggestIngredients(catalogue, 'creme de', [])[0]).toEqual({
			id: 'creme-de',
			hasVariants: true,
		});
	});

	it('finds an ingredient by its German name', () => {
		expect(suggestIds('zitrone')).toEqual(['lemon-juice']);
	});

	it('leaves out an ingredient already chosen', () => {
		expect(suggestIds('rum', ['rum', 'dark-rum'])).toEqual(['light-rum']);
	});

	it.each(['', '  '])('suggests nothing for the query %j', (query) => {
		expect(suggestIds(query)).toEqual([]);
	});

	it('says which ingredient has variants', () => {
		expect(suggestIngredients(CATALOGUE, 'rum', ['dark-rum'])).toEqual([
			{
				id: 'rum',
				hasVariants: true,
			},
			{
				id: 'light-rum',
				hasVariants: false,
			},
		]);
	});
});
