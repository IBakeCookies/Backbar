/* A cocktail's tastes, for the Taste filter on /cocktails. Sour, Bitter,
   Fruity, Herbal and Spicy come from the ingredients carrying that word: 20 %
   of the drink's volume or more, where spirits count toward the volume but
   carry no words. Sweet and Dry come from its sugar: 150 g/L or more is
   Sweet, 50 g/L or less is Dry. Only ml lines count, so a sweetener in
   barspoons leaves a drink neither, and a top-up keeps it from Sweet. The
   cocktail's page leaves out an upstream tag naming a taste (isTasteTag). */

import { describe, expect, it } from 'vitest';
import { getTastes, isTasteTag } from '#lib/business/model/cocktail-taste.ts';

function ingredient(parentId: string | null, sugarGramsPerLitre: number | null, words: string[]) {
	return {
		parentId,
		sugarGramsPerLitre,
		tasteDescriptors: words,
	};
}

// Upstream's parents and values, cut down to the words a rule reads.
const INGREDIENT_BY_ID = new Map([
	['spirits', ingredient(null, 0, ['warming'])],
	['vodka', ingredient('spirits', 0, ['simple', 'clean finish'])],
	['gin', ingredient('spirits', 0, ['herbal', 'spicy', 'floral'])],
	['whiskey', ingredient('spirits', 0, ['woody', 'warming'])],
	['rye-whiskey', ingredient('whiskey', 0, ['spicy', 'peppery', 'fruity'])],
	['bourbon-whiskey', ingredient('whiskey', 0, ['sweet', 'caramel', 'woody'])],
	['lime-juice', ingredient('citrus-juice', 17, ['sour', 'citrusy', 'fruity'])],
	['simple-syrup', ingredient('syrups', 600, ['sweet', 'simple'])],
	['citrus-basil-syrup', ingredient('syrups', null, ['sweet', 'herbal', 'sour'])],
	['sweet-vermouth', ingredient('fortified-wine', 150, ['sweet', 'herbal', 'bitter'])],
	['vermouth-bianco', ingredient('fortified-wine', 140, ['sweet', 'fruity', 'herbaceous'])],
	['campari', ingredient('aperitif', 249, ['bitter', 'herbal'])],
	['cointreau', ingredient('orange-curacao', 233, ['citrusy', 'dry', 'fruity'])],
	['angostura-aromatic-bitters', ingredient('bitters', 3, ['bitter', 'spicy'])],
	['ginger-beer', ingredient('beverages', 100, ['spicy', 'fizzy', 'sweet'])],
	['tonic', ingredient('beverages', 90, ['bitter', 'fizzy'])],
	['club-soda', ingredient('beverages', 0, ['fizzy', 'light body'])],
	['milk', ingredient('beverages', 50, ['creamy'])],
]);

function line(ingredientId: string, amount: number, unit = 'ml', isOptional = false) {
	return {
		ingredientId,
		amount,
		amountMax: null as number | null,
		unit: {
			en: unit,
			de: unit,
		},
		isOptional,
	};
}

function range(ingredientId: string, amount: number, amountMax: number) {
	return {
		...line(ingredientId, amount),
		amountMax,
	};
}

function readTastes(lines: ReturnType<typeof line>[]) {
	return getTastes(lines, INGREDIENT_BY_ID);
}

describe('getTastes', () => {
	describe('a word', () => {
		it.each([
			['sour', 'lime-juice'],
			['bitter', 'campari'],
			['fruity', 'lime-juice'],
			['herbal', 'campari'],
			['spicy', 'ginger-beer'],
		])('reads %s from the ingredients carrying it', (taste, ingredientId) => {
			expect(readTastes([line(ingredientId, 30), line('vodka', 30)])).toContain(taste);
		});

		it('counts when carried by exactly 20 % of the drink', () => {
			expect(readTastes([line('lime-juice', 20), line('vodka', 80)])).toContain('sour');
		});

		it('is left out when carried by less than 20 %', () => {
			expect(readTastes([line('lime-juice', 19), line('vodka', 81)])).not.toContain('sour');
		});

		it('is never read from a spirit', () => {
			expect(readTastes([line('gin', 60)])).not.toContain('herbal');
		});

		it('is never read from a spirit’s variant, at any depth', () => {
			// Rye Whiskey's parent is Whiskey, whose parent is Spirits.
			expect(readTastes([line('rye-whiskey', 60)])).not.toContain('spicy');
		});

		it('still counts a spirit toward the drink’s volume', () => {
			expect(readTastes([line('lime-juice', 19), line('gin', 81)])).not.toContain('sour');
		});

		it('reads Herbal from "herbal" only, not "herbaceous"', () => {
			expect(readTastes([line('vermouth-bianco', 60)])).not.toContain('herbal');
		});
	});

	describe('Sweet and Dry', () => {
		it('is Sweet at 150 g/L of sugar', () => {
			expect(readTastes([line('simple-syrup', 25), line('vodka', 75)])).toContain('sweet');
		});

		it('is not Sweet under 150 g/L', () => {
			expect(readTastes([line('simple-syrup', 24), line('vodka', 76)])).not.toContain('sweet');
		});

		it('ignores upstream’s sweet word', () => {
			// Vermouth Bianco carries "sweet" at 140 g/L.
			expect(readTastes([line('vermouth-bianco', 60)])).not.toContain('sweet');
		});

		it('is Dry at 50 g/L of sugar', () => {
			expect(readTastes([line('sweet-vermouth', 30), line('vodka', 60)])).toContain('dry');
		});

		it('is not Dry over 50 g/L', () => {
			expect(readTastes([line('sweet-vermouth', 31), line('vodka', 59)])).not.toContain('dry');
		});

		it('ignores upstream’s dry word', () => {
			// Cointreau carries "dry" at 233 g/L.
			expect(readTastes([line('cointreau', 60)])).not.toContain('dry');
		});

		it('is not Sweet while a line’s sugar is unknown', () => {
			expect(readTastes([line('simple-syrup', 50), line('citrus-basil-syrup', 50)])).not.toContain(
				'sweet',
			);
		});

		it('is not Dry while a line’s sugar is unknown', () => {
			// Read as 0 g/L, Gin Rickey's 22.5 ml of this syrup would make it Dry.
			expect(readTastes([line('vodka', 60), line('citrus-basil-syrup', 22.5)])).not.toContain(
				'dry',
			);
		});

		it('is not Dry while a sweetener sits in a line not in ml', () => {
			// The Old Fashioned's shape: its only ml line is the Bourbon.
			expect(
				readTastes([line('bourbon-whiskey', 60), line('simple-syrup', 1, 'barspoon')]),
			).not.toContain('dry');
		});

		it('is not Sweet while a sweetener sits in a line not in ml', () => {
			expect(
				readTastes([line('simple-syrup', 50), line('vodka', 50), line('cointreau', 1, 'barspoon')]),
			).not.toContain('sweet');
		});

		it('counts a line not in ml over 50 g/L as a sweetener', () => {
			// A Gin & Tonic whose tonic, at 90 g/L, is a top-up.
			expect(readTastes([line('gin', 60), line('tonic', 1, 'top-up')])).not.toContain('dry');
		});

		it('counts a line not in ml at 50 g/L as no sweetener', () => {
			expect(readTastes([line('vodka', 60), line('milk', 1, 'splash')])).toContain('dry');
		});

		it('is not Sweet with a top-up, which waters it down by an unknown amount', () => {
			expect(
				readTastes([line('simple-syrup', 50), line('vodka', 50), line('club-soda', 1, 'top-up')]),
			).not.toContain('sweet');
		});

		it('stays Dry with a top-up of soda', () => {
			expect(readTastes([line('vodka', 60), line('club-soda', 1, 'top-up')])).toContain('dry');
		});
	});

	it('counts a range by its lower amount', () => {
		// 10 ml is 14 % of the drink; 30 ml would be 33 %.
		expect(readTastes([range('lime-juice', 10, 30), line('vodka', 60)])).not.toContain('sour');
	});

	it('adds no word from a line not in ml', () => {
		// Read as ml, or at 1 ml a dash, the bitters would be 29 % of the drink.
		expect(
			readTastes([line('vodka', 5), line('angostura-aromatic-bitters', 2, 'dash')]),
		).not.toContain('bitter');
	});

	it('waters no word down with a line not in ml', () => {
		expect(
			readTastes([line('lime-juice', 20), line('vodka', 80), line('club-soda', 1, 'top-up')]),
		).toContain('sour');
	});

	it('ignores optional lines', () => {
		expect(readTastes([line('vodka', 60), line('lime-juice', 60, 'ml', true)])).not.toContain(
			'sour',
		);
	});
});

describe('isTasteTag', () => {
	it('is true for a tag naming a taste, in any case', () => {
		expect(['Sour', 'sweet', 'DRY'].map(isTasteTag)).toEqual([true, true, true]);
	});

	it('is false for a tag naming none', () => {
		expect(['Citrusy', 'Herbacious', 'IBA Cocktail'].map(isTasteTag)).toEqual([
			false,
			false,
			false,
		]);
	});
});
