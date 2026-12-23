/* `npm run data:update` turns Bar Assistant's data, at one pinned upstream
   commit, into one committed catalogue the app reads: the hierarchy and bottle
   strengths with our overrides applied, amounts in ml, one spelling per unit, photos linked at
   that commit, German names, and each recipe once. It then reports what
   changed upstream. */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import upstreamJson from '#lib/data/catalogue/fixture/upstream.json';
import { importCatalogue, reportCatalogue } from '#lib/data/catalogue/import-catalogue.ts';

type Upstream = Parameters<typeof importCatalogue>[0];
type UpstreamLine = Upstream['cocktails'][number]['ingredients'][number];

const upstream: Upstream = upstreamJson;
const COMMIT = '230f2d223eeac45ea29b104cbb464901b823afcc';

const NO_OVERRIDES = {
	parentId: {},
	strength: {},
};

const NO_TRANSLATIONS = {
	ingredient: {},
	tag: {},
	glass: {},
	method: {},
	unit: {},
};

function importPlain(data: Upstream = upstream) {
	return importCatalogue(data, NO_OVERRIDES, NO_TRANSLATIONS);
}

function findById<T extends { id: string }>(items: readonly T[], id: string): T {
	const item = items.find((candidate) => candidate.id === id);

	if (!item) throw new Error(`${id} is not in the list`);

	return item;
}

function findLine<T extends { ingredientId: string }>(
	lines: readonly T[],
	ingredientId: string,
): T {
	const line = lines.find((candidate) => candidate.ingredientId === ingredientId);

	if (!line) throw new Error(`no line names ${ingredientId}`);

	return line;
}

function findUpstreamCocktail(id: string) {
	const cocktail = upstream.cocktails.find((candidate) => candidate._id === id);

	if (!cocktail) throw new Error(`${id} is not in the fixture`);

	return cocktail;
}

function withoutUpstream(cocktailId: string, ingredientId: string): Upstream {
	return {
		...upstream,
		cocktails: upstream.cocktails.filter((cocktail) => cocktail._id !== cocktailId),
		ingredients: upstream.ingredients.filter((ingredient) => ingredient._id !== ingredientId),
	};
}

function withSugar(ingredientId: string, sugar: number): Upstream {
	return {
		...upstream,
		ingredients: upstream.ingredients.map((ingredient) =>
			ingredient._id === ingredientId
				? {
						...ingredient,
						sugar_g_per_ml: sugar,
					}
				: ingredient,
		),
	};
}

/** Imports Margarita with its first line changed, and returns that line. */
function importFirstLine(change: Partial<UpstreamLine>) {
	const margarita = findUpstreamCocktail('margarita');

	const cocktail = {
		...margarita,
		ingredients: [
			{
				...margarita.ingredients[0],
				...change,
			},
		],
	};

	return importPlain({
		...upstream,
		cocktails: [cocktail],
	}).cocktails[0].lines[0];
}

function readCommitted(file: string) {
	return JSON.parse(readFileSync(`src/lib/data/catalogue/${file}`, 'utf8'));
}

describe('importCatalogue', () => {
	describe('amounts and units', () => {
		it('converts oz to ml at 30 ml per oz', () => {
			expect(
				importFirstLine({
					amount: 2,
					units: 'oz',
					amount_max: null,
				}),
			).toMatchObject({
				amount: 60,
				unit: {
					en: 'ml',
				},
			});
		});

		it('converts both ends of an oz range', () => {
			const boothby = findById(importPlain().cocktails, 'boothby');

			expect(findLine(boothby.lines, 'sparkling-wine')).toMatchObject({
				amount: 30,
				amountMax: 60,
			});
		});

		// Upstream writes `amount_max: 0` for "no range" on 12 lines across 3 cocktails.
		it("reads upstream's max of 0 as no range", () => {
			expect(
				importFirstLine({
					amount: 30,
					units: 'ml',
					amount_max: 0,
				}).amountMax,
			).toBeNull();
		});

		it('keeps ml amounts as they are', () => {
			expect(
				importFirstLine({
					amount: 45,
					units: 'ml',
					amount_max: null,
				}),
			).toMatchObject({
				amount: 45,
				unit: {
					en: 'ml',
				},
			});
		});

		it.each([
			['drops', 'drop'],
			['dashes', 'dash'],
			['tsp', 'teaspoon'],
			['tablespoons', 'tablespoon'],
			['topup', 'top-up'],
			['top', 'top-up'],
			['leaves', 'leaf'],
			['sprigs', 'sprig'],
			['slices', 'slice'],
			['wedges', 'wedge'],
			['parts', 'part'],
			['scoops', 'scoop'],
			['stalks', 'stalk'],
		])('writes the unit %s as %s', (written, merged) => {
			expect(
				importFirstLine({
					units: written,
				}).unit.en,
			).toBe(merged);
		});

		it.each(['dash', 'barspoon', 'whole', 'pinch', 'strong', '1'])(
			'keeps the unit %s as written',
			(unit) => {
				expect(
					importFirstLine({
						units: unit,
					}).unit.en,
				).toBe(unit);
			},
		);
	});

	describe('hierarchy', () => {
		it('moves an ingredient to the parent the overrides name', () => {
			const catalogue = importCatalogue(
				upstream,
				{
					...NO_OVERRIDES,
					parentId: {
						'vodka-citron': 'spirits',
					},
				},
				NO_TRANSLATIONS,
			);

			expect(findById(catalogue.ingredients, 'vodka-citron').parentId).toBe('spirits');
		});

		it("keeps upstream's parent for an ingredient the overrides leave alone", () => {
			const catalogue = importCatalogue(
				upstream,
				{
					...NO_OVERRIDES,
					parentId: {
						'vodka-citron': 'spirits',
					},
				},
				NO_TRANSLATIONS,
			);

			expect(findById(catalogue.ingredients, 'old-tom-gin').parentId).toBe('gin');
		});

		it('fails when an override names an ingredient upstream does not have', () => {
			expect(() =>
				importCatalogue(
					upstream,
					{
						...NO_OVERRIDES,
						parentId: {
							'retired-gin': 'spirits',
						},
					},
					NO_TRANSLATIONS,
				),
			).toThrow(/retired-gin/);
		});

		it('fails when an override names a parent upstream does not have', () => {
			expect(() =>
				importCatalogue(
					upstream,
					{
						...NO_OVERRIDES,
						parentId: {
							'vodka-citron': 'retired-group',
						},
					},
					NO_TRANSLATIONS,
				),
			).toThrow(/retired-group/);
		});
	});

	describe('strength', () => {
		const catalogue = () =>
			importCatalogue(
				upstream,
				{
					...NO_OVERRIDES,
					strength: {
						'vodka-citron': 37.5,
					},
				},
				NO_TRANSLATIONS,
			);

		it('gives a bottle the strength the overrides name', () => {
			expect(findById(catalogue().ingredients, 'vodka-citron').strength).toBe(37.5);
		});

		it("keeps upstream's strength for a bottle the overrides leave alone", () => {
			expect(findById(catalogue().ingredients, 'old-tom-gin').strength).toBe(
				upstream.ingredients.find(({ _id }) => _id === 'old-tom-gin')!.strength,
			);
		});

		it('fails when an override names a bottle upstream does not have', () => {
			expect(() =>
				importCatalogue(
					upstream,
					{
						...NO_OVERRIDES,
						strength: {
							'retired-gin': 40,
						},
					},
					NO_TRANSLATIONS,
				),
			).toThrow(/retired-gin/);
		});

		// 60 ml rye, 30 ml vermouth, 3 dashes and now 30 ml at 12%, stirred.
		it.each([
			['reckons a drink with that bottle again', 'boothby', 22.95],
			['keeps a drink with that bottle and no abv as having none', 'reno', null],
			["keeps upstream's abv for every other drink", 'whiskey-sour', 16],
		])('%s', (_, id, abv) => {
			const { cocktails } = importCatalogue(
				upstream,
				{
					...NO_OVERRIDES,
					strength: {
						'sparkling-wine': 12,
						'gentian-liqueur': 16,
					},
				},
				NO_TRANSLATIONS,
			);

			expect(findById(cocktails, id).abv).toBe(abv);
		});
	});

	describe('records', () => {
		it('normalises an ingredient', () => {
			expect(findById(importPlain().ingredients, 'vodka-citron')).toEqual({
				id: 'vodka-citron',
				parentId: 'vodka',
				name: {
					en: 'Vodka Citron',
				},
				strength: 40,
				sugarGramsPerLitre: 0,
				tasteDescriptors: ['citrusy', 'fruity', 'refreshing'],
			});
		});

		it('lowercases the taste words, which upstream writes either way', () => {
			const capitalised = {
				...upstream,
				ingredients: upstream.ingredients.map((ingredient) => ({
					...ingredient,
					taste_descriptors: ingredient.taste_descriptors.map((word) => word.toUpperCase()),
				})),
			};

			expect(
				findById(importPlain(capitalised).ingredients, 'vodka-citron').tasteDescriptors,
			).toEqual(['citrusy', 'fruity', 'refreshing']);
		});

		it('normalises a cocktail', () => {
			expect(findById(importPlain().cocktails, 'margarita')).toMatchObject({
				id: 'margarita',
				name: 'Margarita',
				abv: 24,
				tags: [
					{
						en: 'Contemporary Classics',
					},
					{
						en: 'IBA Cocktail',
					},
					{
						en: 'Margarita',
					},
				],
				glass: {
					en: 'Margarita',
				},
				method: {
					en: 'Shake',
				},
				garnish: 'Half salt rim (Optional)',
				instructions: expect.stringContaining('Shake and strain'),
				description: expect.stringContaining('The true Margarita'),
			});
		});

		it('normalises a recipe line', () => {
			const margarita = findById(importPlain().cocktails, 'margarita');

			expect(margarita.lines[3]).toEqual({
				ingredientId: 'agave-syrup',
				amount: 1,
				amountMax: null,
				unit: {
					en: 'barspoon',
				},
				isOptional: true,
				isSpecified: false,
				substituteIds: [],
				note: null,
			});
		});

		it('keeps a line the recipe specifies exactly', () => {
			const fieldTrip = findById(importPlain().cocktails, 'field-trip');

			expect(findLine(fieldTrip.lines, 'mezcal').isSpecified).toBe(true);
		});

		it("keeps a line's recipe substitutes", () => {
			const boulevardier = findById(importPlain().cocktails, 'boulevardier');

			expect(findLine(boulevardier.lines, 'bourbon-whiskey').substituteIds).toEqual([
				'rye-whiskey',
			]);
		});

		it('keeps a cocktail without an abv as having none', () => {
			expect(findById(importPlain().cocktails, 'reno').abv).toBeNull();
		});
	});

	describe('photos', () => {
		it('links the photo at the pinned commit, with its credit', () => {
			expect(findById(importPlain().cocktails, 'margarita').photo).toEqual({
				url: `https://raw.githubusercontent.com/bar-assistant/data/${COMMIT}/data/cocktails/margarita/margarita.webp`,
				credit: 'Punch',
			});
		});

		it('picks the image with the lowest sort', () => {
			const margarita = findUpstreamCocktail('margarita');

			const second = {
				...margarita.images[0],
				uri: 'file:///margarita-2.webp',
				sort: 2,
			};

			const cocktail = {
				...margarita,
				images: [second, ...margarita.images],
			};

			const catalogue = importPlain({
				...upstream,
				cocktails: [cocktail],
			});

			expect(catalogue.cocktails[0].photo?.url).toMatch(/\/margarita\.webp$/);
		});
	});

	describe('German names', () => {
		it('takes an ingredient name from the translations', () => {
			const catalogue = importCatalogue(upstream, NO_OVERRIDES, {
				...NO_TRANSLATIONS,
				ingredient: {
					'lime-juice': 'Limettensaft',
				},
			});

			expect(findById(catalogue.ingredients, 'lime-juice').name).toEqual({
				en: 'Lime juice',
				de: 'Limettensaft',
			});
		});

		it('leaves German out of a name the translations lack', () => {
			expect(findById(importPlain().ingredients, 'lime-juice').name).toEqual({
				en: 'Lime juice',
			});
		});

		it.each([
			[
				'tag',
				{
					tag: {
						'IBA Cocktail': 'IBA-Cocktail',
					},
				},
				'IBA-Cocktail',
			],
			[
				'glass',
				{
					glass: {
						Margarita: 'Margaritaglas',
					},
				},
				'Margaritaglas',
			],
			[
				'method',
				{
					method: {
						Shake: 'Shaken',
					},
				},
				'Shaken',
			],
			[
				'unit',
				{
					unit: {
						barspoon: 'Barlöffel',
					},
				},
				'Barlöffel',
			],
		] as const)('translates the %s', (kind, translation, german) => {
			const catalogue = importCatalogue(upstream, NO_OVERRIDES, {
				...NO_TRANSLATIONS,
				...translation,
			});

			const margarita = findById(catalogue.cocktails, 'margarita');

			const translated = {
				tag: margarita.tags[1],
				glass: margarita.glass,
				method: margarita.method,
				unit: margarita.lines[3].unit,
			};

			expect(translated[kind]?.de).toBe(german);
		});
	});

	describe('duplicates', () => {
		function withMargaritaCopy(change: Partial<Upstream['cocktails'][number]>): Upstream {
			const margarita = findUpstreamCocktail('margarita');

			return {
				...upstream,
				cocktails: [
					...upstream.cocktails,
					{
						...margarita,
						_id: 'margarita-2',
						instructions: 'Shake with ice and strain.',
						tags: [],
						...change,
					},
				],
			};
		}

		function listMargaritaIds(data: Upstream) {
			return importPlain(data)
				.cocktails.map((cocktail) => cocktail.id)
				.filter((id) => id.startsWith('margarita'));
		}

		it('keeps only the first of two cocktails with the same name and recipe', () => {
			expect(listMargaritaIds(withMargaritaCopy({}))).toEqual(['margarita']);
		});

		it('keeps a cocktail of the same name with another recipe', () => {
			const margarita = findUpstreamCocktail('margarita');

			expect(
				listMargaritaIds(
					withMargaritaCopy({
						ingredients: margarita.ingredients.slice(1),
					}),
				),
			).toEqual(['margarita', 'margarita-2']);
		});

		it('keeps a cocktail of the same recipe under another name', () => {
			expect(
				listMargaritaIds(
					withMargaritaCopy({
						name: 'Tommy’s Margarita',
					}),
				),
			).toEqual(['margarita', 'margarita-2']);
		});
	});
});

describe('reportCatalogue', () => {
	it('lists the cocktails and ingredients upstream added', () => {
		const previous = importPlain(withoutUpstream('reno', 'vodka-citron'));

		expect(reportCatalogue(previous, importPlain()).added).toEqual({
			cocktail: ['reno'],
			ingredient: ['vodka-citron'],
		});
	});

	it('lists the cocktails and ingredients upstream removed', () => {
		const next = importPlain(withoutUpstream('reno', 'vodka-citron'));

		expect(reportCatalogue(importPlain(), next).removed).toEqual({
			cocktail: ['reno'],
			ingredient: ['vodka-citron'],
		});
	});

	it.each([
		['ingredient', 'lime-juice'],
		['tag', 'IBA Cocktail'],
		['glass', 'Margarita'],
		['method', 'Shake'],
		['unit', 'barspoon'],
	])('lists the %s %s while it has no German name', (kind, key) => {
		const catalogue = importPlain();

		expect(reportCatalogue(catalogue, catalogue).untranslated).toContainEqual({
			kind,
			key,
		});
	});

	it('lists an untranslated name once however often it is used', () => {
		const catalogue = importPlain();
		const untranslated = reportCatalogue(catalogue, catalogue).untranslated;

		expect(untranslated.filter(({ key }) => key === 'IBA Cocktail')).toHaveLength(1);
	});

	it('does not list a name the translations cover', () => {
		const catalogue = importCatalogue(upstream, NO_OVERRIDES, {
			...NO_TRANSLATIONS,
			ingredient: {
				'lime-juice': 'Limettensaft',
			},
		});

		expect(reportCatalogue(catalogue, catalogue).untranslated).not.toContainEqual({
			kind: 'ingredient',
			key: 'lime-juice',
		});
	});

	it('warns about a variant at least 100 g/L sweeter than a parent some recipe names', () => {
		const catalogue = importPlain();

		expect(reportCatalogue(catalogue, catalogue).sweeterVariants).toEqual(['agave-syrup']);
	});

	it('does not warn about a variant 99 g/L sweeter', () => {
		const catalogue = importPlain(withSugar('agave-syrup', 699));

		expect(reportCatalogue(catalogue, catalogue).sweeterVariants).toEqual([]);
	});

	it('does not warn when no recipe names the parent', () => {
		const catalogue = importCatalogue(
			upstream,
			{
				...NO_OVERRIDES,
				parentId: {
					'agave-syrup': 'syrups',
				},
			},
			NO_TRANSLATIONS,
		);

		expect(reportCatalogue(catalogue, catalogue).sweeterVariants).toEqual([]);
	});
});

describe('the committed catalogue', () => {
	it('records the upstream commit it was imported from', () => {
		expect(readCommitted('catalogue.json').commit).toMatch(/^[0-9a-f]{40}$/);
	});

	it.each(['parentId', 'strength'])('carries every committed %s override', (field) => {
		const { ingredients } = readCommitted('catalogue.json');
		const overrides = Object.entries(readCommitted('override.json')[field]);

		expect(overrides).not.toEqual([]);

		expect(
			overrides.map(([id]) => [
				id,
				ingredients.find((ingredient: { id: string }) => ingredient.id === id)?.[field],
			]),
		).toEqual(overrides);
	});

	it('has no oz amounts left', () => {
		const catalogue = readCommitted('catalogue.json');

		const units = catalogue.cocktails.flatMap((cocktail: { lines: { unit: { en: string } }[] }) =>
			cocktail.lines.map((line) => line.unit.en),
		);

		expect(units).not.toContain('oz');
	});

	it('has no range ending at 0', () => {
		const catalogue = readCommitted('catalogue.json');

		const maxima = catalogue.cocktails.flatMap(
			(cocktail: { lines: { amountMax: number | null }[] }) =>
				cocktail.lines.map((line) => line.amountMax),
		);

		expect(maxima).not.toContain(0);
	});

	it('has no cocktail twice under one name and recipe', () => {
		const catalogue = readCommitted('catalogue.json');
		const seen = new Set<string>();

		const copyIds = catalogue.cocktails
			.filter((cocktail: { name: string; lines: unknown[] }) => {
				const key = JSON.stringify([cocktail.name, cocktail.lines]);
				const isCopy = seen.has(key);

				seen.add(key);

				return isCopy;
			})
			.map((cocktail: { id: string }) => cocktail.id);

		expect(copyIds).toEqual([]);
	});

	it('has a German name for every ingredient, tag, glass, method and unit', () => {
		const catalogue = readCommitted('catalogue.json');

		expect(reportCatalogue(catalogue, catalogue).untranslated).toEqual([]);
	});
});
