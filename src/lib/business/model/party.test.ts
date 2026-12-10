// Validates stored party picks on read (src/lib/data/AGENTS.md, R4). Brief: e2e/party-list.e2e.ts.

import { describe, expect, it } from 'vitest';
import { resolveParty } from '#lib/business/model/party.ts';

const CATALOGUE_IDS = new Set(['gimlet', 'margarita', 'negroni']);

function saved(cocktailId: unknown, servings: unknown) {
	return {
		cocktailId,
		servings,
	};
}

describe('resolveParty', () => {
	it('keeps every pick of a cocktail the catalogue has, with its servings', () => {
		expect(resolveParty([saved('gimlet', 1), saved('negroni', 4)], CATALOGUE_IDS)).toEqual(
			new Map([
				['gimlet', 1],
				['negroni', 4],
			]),
		);
	});

	it('drops the pick of a cocktail the catalogue no longer has', () => {
		expect(resolveParty([saved('gimlet', 2), saved('retired-sour', 2)], CATALOGUE_IDS)).toEqual(
			new Map([['gimlet', 2]]),
		);
	});

	it.each([0, -1, 1.5, '2', null, Number.NaN, Number.POSITIVE_INFINITY])(
		'drops a pick of %o servings',
		(servings) => {
			expect(resolveParty([saved('gimlet', 2), saved('negroni', servings)], CATALOGUE_IDS)).toEqual(
				new Map([['gimlet', 2]]),
			);
		},
	);

	it('drops an entry that is not a pick', () => {
		expect(
			resolveParty(
				[
					saved('gimlet', 2),
					7,
					null,
					'margarita',
					{
						servings: 2,
					},
					saved(7, 2),
				],
				CATALOGUE_IDS,
			),
		).toEqual(new Map([['gimlet', 2]]));
	});

	it('keeps the last of a cocktail picked twice', () => {
		expect(resolveParty([saved('gimlet', 2), saved('gimlet', 3)], CATALOGUE_IDS)).toEqual(
			new Map([['gimlet', 3]]),
		);
	});

	it.each([
		undefined,
		null,
		'gimlet',
		{
			gimlet: 2,
		},
	])('reads %o as no picks', (stored) => {
		expect(resolveParty(stored, CATALOGUE_IDS)).toEqual(new Map());
	});
});
