// Validates stored party picks on read (src/lib/data/AGENTS.md, R4); /party's Shelf column optional
// check and Prep counts. Brief: e2e/party-list.e2e.ts.

import type { TranslatableName } from '#lib/data/type/catalogue.ts';
import { describe, expect, it } from 'vitest';
import { catalogueFixture } from '#lib/business/model/catalogue.fixture.ts';
import {
	countPartyServings,
	findRunningLowIds,
	findUnfilledOptionalIds,
	listPartyGarnishes,
	resolveParty,
} from '#lib/business/model/party.ts';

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

// What Amounts' Shelf column calls Running low. Brief: e2e/running-low.e2e.ts.
describe('findRunningLowIds', () => {
	it('lists the lines a bottle running low fills, an optional one too', () => {
		const shelf = new Set(['tequila-blanco', 'triple-sec', 'egg-white']);

		expect(findRunningLowIds(SOURS, shelf, new Set(['tequila-blanco', 'egg-white']))).toEqual(
			new Set(['tequila-blanco', 'egg-white']),
		);
	});

	it('goes by the bottle that fills the line: a low Lemon is what makes Lemon juice', () => {
		expect(findRunningLowIds(SOURS, new Set(['lemon']), new Set(['lemon']))).toEqual(
			new Set(['lemon-juice']),
		);
	});

	it('leaves out a line its own bottle fills, though a stand-in is running low', () => {
		expect(findRunningLowIds(SOURS, new Set(['lemon', 'lemon-juice']), new Set(['lemon']))).toEqual(
			new Set(),
		);
	});

	it('leaves out a bottle that is out', () => {
		expect(findRunningLowIds(SOURS, new Set(), new Set(['tequila-blanco']))).toEqual(new Set());
	});
});

/** Margarita's optional Agave syrup and Whiskey Sour's optional Egg white. */
const SOURS = {
	ingredients: catalogueFixture.ingredients,
	cocktails: catalogueFixture.cocktails.filter(
		({ id }) => id === 'margarita' || id === 'whiskey-sour',
	),
};

describe('findUnfilledOptionalIds', () => {
	it('lists the optional lines the shelf does not fill, never a required one', () => {
		expect(findUnfilledOptionalIds(SOURS, new Set())).toEqual(
			new Set(['agave-syrup', 'egg-white']),
		);
	});

	it('leaves out an optional line the shelf fills', () => {
		expect(findUnfilledOptionalIds(SOURS, new Set(['egg-white']))).toEqual(
			new Set(['agave-syrup']),
		);
	});

	it('leaves out an optional line a stand-in fills', () => {
		expect(findUnfilledOptionalIds(SOURS, new Set(['egg']))).toEqual(new Set(['agave-syrup']));
	});

	it('never lists an optional Water line', () => {
		expect(
			findUnfilledOptionalIds(
				{
					ingredients: catalogueFixture.ingredients,
					cocktails: [
						{
							id: 'long-sour',
							lines: [
								{
									ingredientId: 'water',
									isOptional: true,
									isSpecified: false,
									substituteIds: [],
								},
							],
						},
					],
				},
				new Set(),
			),
		).toEqual(new Set());
	});
});

const COUPE = {
	en: 'Coupe',
	de: 'Coupette',
};

const ROCKS = {
	en: 'Rocks',
	de: 'Tumbler',
};

const SHAKE = {
	en: 'Shake',
	de: 'Shaken',
};

const STIR = {
	en: 'Stir',
	de: 'Rühren',
};

function prepPick(
	glass: TranslatableName | null,
	method: TranslatableName | null,
	servings: number,
) {
	return {
		cocktail: {
			glass,
			method,
		},
		servings,
	};
}

describe('countPartyServings', () => {
	const picks = [prepPick(COUPE, SHAKE, 2), prepPick(ROCKS, STIR, 1), prepPick(COUPE, STIR, 3)];

	it('adds the servings of the picks that share a glass, keyed by its English word', () => {
		expect(countPartyServings(picks, 'glass')).toEqual(
			new Map([
				[
					'Coupe',
					{
						name: COUPE,
						count: 5,
					},
				],
				[
					'Rocks',
					{
						name: ROCKS,
						count: 1,
					},
				],
			]),
		);
	});

	it('counts by method when asked', () => {
		expect(countPartyServings(picks, 'method')).toEqual(
			new Map([
				[
					'Shake',
					{
						name: SHAKE,
						count: 2,
					},
				],
				[
					'Stir',
					{
						name: STIR,
						count: 4,
					},
				],
			]),
		);
	});

	it('leaves out a pick without one', () => {
		expect(
			countPartyServings([prepPick(null, SHAKE, 2), prepPick(ROCKS, null, 1)], 'glass'),
		).toEqual(
			new Map([
				[
					'Rocks',
					{
						name: ROCKS,
						count: 1,
					},
				],
			]),
		);
	});
});

function garnishPick(garnish: string | null, servings: number) {
	return {
		cocktail: {
			garnish,
		},
		servings,
	};
}

describe('listPartyGarnishes', () => {
	it('lists the picks with a garnish, in their order, each beside it', () => {
		expect(listPartyGarnishes([garnishPick('Lime wheel', 2), garnishPick('Cherry', 3)])).toEqual([
			{
				...garnishPick('Lime wheel', 2),
				garnish: 'Lime wheel',
			},
			{
				...garnishPick('Cherry', 3),
				garnish: 'Cherry',
			},
		]);
	});

	it('leaves out a pick without a garnish', () => {
		expect(listPartyGarnishes([garnishPick(null, 1), garnishPick('Cherry', 3)])).toEqual([
			{
				...garnishPick('Cherry', 3),
				garnish: 'Cherry',
			},
		]);
	});
});
