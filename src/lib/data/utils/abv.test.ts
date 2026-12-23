/* A drink's strength comes out as upstream's own `abv` does, so a drink whose
   bottle we correct can be reckoned again. */

import { describe, expect, it } from 'vitest';
import upstream from '#lib/data/catalogue/catalogue.json';
import { reckonAbv } from '#lib/data/utils/abv.ts';

const ingredientById = new Map(
	upstream.ingredients.map((ingredient) => [ingredient.id, ingredient]),
);

describe('reckonAbv', () => {
	it.each([
		['spoons and dashes', 'barmuda-triangle'],
		['a top-up as 60 ml', 'amari-palmer'],
		['a part as 30 ml', 'caribeno'],
		['a tablespoon as 5 ml', 'hot-buttered-rum'],
		['a unit with no volume as nothing', 'amen-corner'],
		['no method as no water', 'canary-nest'],
	])('counts %s, as upstream does', (_, id) => {
		const cocktail = upstream.cocktails.find((candidate) => candidate.id === id)!;

		expect(reckonAbv(cocktail, ingredientById)).toBeCloseTo(cocktail.abv!, 2);
	});
});
