/* The bottles "Start with a basic bar" puts on an empty shelf: the shelf can
   hold each one, and none is there for nothing. */

import { describe, expect, it } from 'vitest';
import addition from '#lib/data/catalogue/addition.json';
import upstream from '#lib/data/catalogue/catalogue.json';
import { isTickable, listNamedIds, matchCocktails } from '#lib/business/model/matching.ts';
import { STARTER_BOTTLE_IDS } from '#lib/business/model/starter-bar.ts';

const catalogue = {
	ingredients: [...upstream.ingredients, ...addition.ingredients],
	cocktails: [...upstream.cocktails, ...addition.cocktails],
};

function listReadyIds(shelf: readonly string[]) {
	return matchCocktails(catalogue, new Set(shelf))
		.filter((match) => match.missing.length === 0)
		.map((match) => match.cocktailId);
}

// The weekly data update fails here, naming the bottle, when upstream renames or stops using one.
describe('STARTER_BOTTLE_IDS', () => {
	it('holds only bottles /shelf can tick', () => {
		const namedIds = listNamedIds(catalogue.cocktails);

		// From the catalogue's own ids: isTickable alone passes a dropped Lime, which still makes lime juice.
		const tickableIds = catalogue.ingredients
			.map(({ id }) => id)
			.filter((id) => isTickable(catalogue.ingredients, namedIds, id));

		expect(STARTER_BOTTLE_IDS.filter((id) => !tickableIds.includes(id))).toEqual([]);
	});

	it('makes the classics it was picked for', () => {
		expect(listReadyIds(STARTER_BOTTLE_IDS)).toEqual(
			expect.arrayContaining(['daiquiri', 'margarita', 'negroni', 'old-fashioned']),
		);
	});

	it('holds no bottle that makes nothing', () => {
		const readyCount = listReadyIds(STARTER_BOTTLE_IDS).length;

		const idleIds = STARTER_BOTTLE_IDS.filter(
			(id) =>
				listReadyIds(STARTER_BOTTLE_IDS.filter((other) => other !== id)).length === readyCount,
		);

		expect(idleIds).toEqual([]);
	});
});
