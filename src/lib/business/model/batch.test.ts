/* What /party's Batch ahead card says of a drink bottled before the party: how
   much of everything for its servings, the water that stirring over ice would
   have added, and whether the bottle can go in the freezer. */

import { describe, expect, it } from 'vitest';
import addition from '#lib/data/catalogue/addition.json';
import upstream from '#lib/data/catalogue/catalogue.json';
import { listBatches } from '#lib/business/model/batch.ts';

const ingredientById = new Map([
	['spirits', family()],
	['gin', bottle('spirits', 40)],
	['aperitif', family()],
	['campari', bottle('aperitif', 25)],
	['fortified-wine', family()],
	['sweet-vermouth', bottle('fortified-wine', 16)],
	['bitters', family()],
	['orange-bitters', bottle('bitters', 40)],
	['sweeteners', family()],
	['simple-syrup', bottle('sweeteners', 0)],
	['juices', family()],
	['lemon-juice', bottle('juices', 0)],
	['beverages-sodas', family()],
	['club-soda', bottle('beverages-sodas', 0)],
	['dairy', family()],
	['cream', bottle('dairy', 0)],
]);

function family() {
	return {
		parentId: null as string | null,
		strength: 0,
	};
}

function bottle(parentId: string, strength: number) {
	return {
		parentId: parentId as string | null,
		strength,
	};
}

function line(ingredientId: string, amount: number, unit = 'ml', isOptional = false) {
	return {
		ingredientId,
		amount,
		amountMax: null as number | null,
		unit: {
			en: unit,
		},
		isOptional,
	};
}

function pick(method: string | null, lines: ReturnType<typeof line>[], servings = 8) {
	return {
		cocktail: {
			method:
				method === null
					? null
					: {
							en: method,
						},
			lines,
		},
		servings,
	};
}

const NEGRONI = [line('gin', 30), line('campari', 30), line('sweet-vermouth', 30)];

function getBatch(method: string, lines: ReturnType<typeof line>[], servings?: number) {
	return listBatches([pick(method, lines, servings)], ingredientById)[0];
}

describe('listBatches', () => {
	it('multiplies every line by the servings and puts the water last', () => {
		const { lines } = getBatch('Build', [
			...NEGRONI,
			{
				...line('orange-bitters', 2, 'dash', true),
				amountMax: 5,
			},
		]);

		expect(lines).toMatchObject([
			{
				ingredientId: 'gin',
				amount: 240,
				amountMax: null,
			},
			{
				ingredientId: 'campari',
				amount: 240,
			},
			{
				ingredientId: 'sweet-vermouth',
				amount: 240,
			},
			{
				ingredientId: 'orange-bitters',
				amount: 16,
				amountMax: 40,
				unit: {
					en: 'dash',
				},
				isOptional: true,
			},
			{
				ingredientId: 'water',
				amount: 72,
				amountMax: null,
				unit: {
					en: 'ml',
				},
				isOptional: false,
			},
		]);
	});

	// The factors `estimateAbv` reckons a drink's strength with: water, total, pour.
	it.each([
		['built', 'Build', [72, 792, 99]],
		['stirred', 'Stir', [144, 864, 108]],
	])('waters a %s drink down as much as its method does', (_, method, expected) => {
		const { lines, total, pour } = getBatch(method, NEGRONI);

		expect([lines.at(-1)!.amount, total, pour]).toEqual(expected);
	});

	it('counts spoons, dashes and drops, so the bottle is big enough', () => {
		// 60 ml, 5 ml a spoon, 0.3 ml a dash, 0.05 ml a drop: 70.65 ml a drink, 847.8 ml for 10 with water.
		const { total, pour } = getBatch(
			'Stir',
			[
				line('gin', 60),
				line('simple-syrup', 1, 'barspoon'),
				line('simple-syrup', 1, 'teaspoon'),
				line('orange-bitters', 2, 'dash'),
				line('orange-bitters', 1, 'drop'),
			],
			10,
		);

		expect(total).toBe(848);
		expect(pour).toBe(85);
	});

	it('gives whole millilitres', () => {
		// For three, 28.2 ml of water and 169.2 ml in all: 56.4 ml each.
		const { lines, total, pour } = getBatch('Stir', [line('gin', 47)], 3);

		expect([lines.at(-1)!.amount, total, pour]).toEqual([28, 169, 56]);
	});

	it.each([
		['at 22% with the water in, freezes', 66, true],
		['just under 22%, does not', 65, false],
	])('a drink %s', (_, gin, isFreezable) => {
		const lines = [line('gin', gin), line('simple-syrup', 100 - gin)];

		expect(getBatch('Stir', lines).isFreezable).toBe(isFreezable);
	});

	it.each([
		['a stirred drink from the freezer without ice', 'Stir', 'gin', false],
		['a stirred drink from the fridge over ice', 'Stir', 'sweet-vermouth', true],
		['a built drink over ice, which its water allows for', 'Build', 'gin', true],
	])('pours %s', (_, method, ingredientId, isOverIce) => {
		expect(getBatch(method, [line(ingredientId, 60)]).isOverIce).toBe(isOverIce);
	});

	it.each([
		['one serving', pick('Stir', NEGRONI, 1)],
		['a shaken drink', pick('Shake', NEGRONI)],
		['a drink without a method', pick(null, NEGRONI)],
		['juice', pick('Stir', [...NEGRONI, line('lemon-juice', 15)])],
		['juice that is optional', pick('Stir', [...NEGRONI, line('lemon-juice', 15, 'ml', true)])],
		['bubbles', pick('Build', [...NEGRONI, line('club-soda', 60)])],
		['cream', pick('Stir', [...NEGRONI, line('cream', 15)])],
		['a top-up', pick('Build', [...NEGRONI, line('sweet-vermouth', 1, 'top-up')])],
		['a unit with no volume', pick('Stir', [...NEGRONI, line('simple-syrup', 1, 'part')])],
	])('leaves out %s', (_, left) => {
		expect(listBatches([left], ingredientById)).toEqual([]);
	});

	it('keeps the picks’ order, each beside its batch', () => {
		const picks = [
			pick('Stir', [line('gin', 60)], 4),
			pick('Shake', NEGRONI),
			pick('Build', NEGRONI, 2),
		];

		expect(listBatches(picks, ingredientById)).toMatchObject([
			{
				...picks[0],
				total: 288,
			},
			{
				...picks[2],
				total: 198,
			},
		]);
	});
});

// The weekly data update fails here when upstream renames an ingredient family or refiles a classic.
describe('the catalogue', () => {
	const cocktailById = new Map(
		[...upstream.cocktails, ...addition.cocktails].map((cocktail) => [cocktail.id, cocktail]),
	);

	const catalogueIngredientById = new Map(
		[...upstream.ingredients, ...addition.ingredients].map((ingredient) => [
			ingredient.id,
			ingredient,
		]),
	);

	function listCatalogueBatches(cocktailIds: string[]) {
		return listBatches(
			cocktailIds.map((id) => ({
				cocktail: cocktailById.get(id)!,
				servings: 2,
			})),
			catalogueIngredientById,
		);
	}

	function listBatchedIds(cocktailIds: string[]) {
		return listCatalogueBatches(cocktailIds).map(({ cocktail }) => cocktail.id);
	}

	it('batches the classics, one at least for every ingredient family', () => {
		// Spirits, aperitifs and vermouth; bitters and sweeteners; liqueurs; crèmes; saline.
		const classics = [
			'negroni',
			'old-fashioned',
			'manhattan',
			'martini',
			'black-russian',
			'stinger',
			'el-abuelo',
		];

		expect(listBatchedIds(classics)).toEqual(classics);
	});

	it('leaves out stirred and built drinks with juice, bubbles, coffee or wine', () => {
		expect(
			listBatchedIds(['amalfi-frappe', 'gin-tonic', 'negroni-sbagliato', 'cafe-racer', 'kir']),
		).toEqual([]);
	});

	it('freezes the strong drinks whose bottle upstream lists at 0%, and not Bamboo', () => {
		const strong = ['bentons-old-fashioned', 'rocinante', 'island-time', 'tobacco-road'];

		expect(
			listCatalogueBatches([...strong, 'bamboo'])
				.filter(({ isFreezable }) => isFreezable)
				.map(({ cocktail }) => cocktail.id),
		).toEqual(strong);
	});
});
