/* What a stored party list may still name (src/lib/data/AGENTS.md, R4), and what
   /party says the list takes: the bottles to buy, the amounts, where each one's
   bottle stands, and what to prepare (the flow: e2e/party-list.e2e.ts). */

import type { Cocktail, RecipeLine } from '#lib/data/type/catalogue.ts';
import { describe, expect, it } from 'vitest';
import { planParty, resolveParty } from '#lib/business/model/party.ts';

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

function named(en: string) {
	return {
		en,
		de: `${en} (de)`,
	};
}

const ML = named('ml');

function line(ingredientId: string, change: Partial<RecipeLine> = {}): RecipeLine {
	return {
		ingredientId,
		amount: 30,
		amountMax: null,
		unit: ML,
		isOptional: false,
		isSpecified: false,
		substituteIds: [],
		note: null,
		...change,
	};
}

/** A cocktail of these lines, picked at these servings. */
function pick(
	name: string,
	lines: RecipeLine[],
	{ servings = 1, ...change }: Partial<Cocktail> & { servings?: number } = {},
) {
	return {
		cocktail: {
			id: name.toLowerCase(),
			name,
			abv: null,
			tags: [],
			glass: null,
			method: null,
			garnish: null,
			instructions: '',
			description: null,
			photo: null,
			lines,
			...change,
		},
		servings,
	};
}

const INGREDIENTS = ['gin', 'lemon', 'lemon-juice', 'orange-bitters', 'soda', 'water'].map(
	(id) => ({
		id,
		parentId: id === 'gin' ? 'spirits' : null,
		name: named(id),
		strength: id === 'gin' ? 40 : 0,
		sugarGramsPerLitre: null,
		tasteDescriptors: [],
	}),
);

function plan(picks: ReturnType<typeof pick>[], shelf: string[] = [], runningLow: string[] = []) {
	return planParty(picks, {
		ingredients: INGREDIENTS,
		shelf: new Set(shelf),
		runningLowIds: new Set(runningLow),
	});
}

describe('planParty', () => {
	describe('the bottles to buy', () => {
		const FIZZ = pick('Fizz', [line('gin'), line('lemon-juice'), line('soda')]);

		const SOUR = pick('Sour', [
			line('lemon-juice', {
				amount: 20,
			}),
			line('orange-bitters', {
				isOptional: true,
			}),
			line('water'),
		]);

		it('lists each bottle once, beside the picks that lack it and what they need of it', () => {
			const { picks, missingBottles } = plan([FIZZ, SOUR], ['gin']);

			expect(picks.map((planned) => planned.missing)).toEqual([
				['lemon-juice', 'soda'],
				['lemon-juice'],
			]);

			expect([...missingBottles.keys()]).toEqual(['lemon-juice', 'soda']);

			expect(missingBottles.get('lemon-juice')).toMatchObject({
				cocktailNames: ['Fizz', 'Sour'],
				totals: [
					{
						amount: 50,
					},
				],
			});
		});

		it('leaves out what a pick with a stand-in takes', () => {
			const { missingBottles } = plan(
				[
					FIZZ,
					pick('Smash', [
						line('lemon-juice', {
							amount: 20,
							substituteIds: ['orange-bitters'],
						}),
					]),
				],
				['orange-bitters'],
			);

			expect(missingBottles.get('lemon-juice')).toMatchObject({
				cocktailNames: ['Fizz'],
				totals: [
					{
						amount: 30,
					},
				],
			});
		});

		it('leaves an optional amount out of what a missing bottle needs', () => {
			const { missingBottles } = plan([
				pick('Fizz', [
					line('gin'),
					line('gin', {
						amount: 5,
						isOptional: true,
					}),
				]),
			]);

			expect(missingBottles.get('gin')!.totals.map((total) => total.amount)).toEqual([30]);
		});
	});

	describe('the amounts', () => {
		function totalsOf(ingredientId: string, picks: ReturnType<typeof pick>[]) {
			return plan(picks)
				.amounts.get(ingredientId)!
				.map(({ amount, amountMax, unit, isOptional }) => [amount, amountMax, unit.en, isOptional]);
		}

		it('adds an ingredient up over the picks, each times its servings', () => {
			expect(
				totalsOf('gin', [
					pick('Fizz', [line('gin')], {
						servings: 3,
					}),
					pick('Sour', [
						line('gin', {
							amount: 45,
						}),
					]),
				]),
			).toEqual([[135, null, 'ml', false]]);
		});

		it('is a range when one of its amounts is', () => {
			expect(
				totalsOf('gin', [
					pick(
						'Fizz',
						[
							line('gin', {
								amount: 45,
								amountMax: 60,
							}),
						],
						{
							servings: 2,
						},
					),
					pick('Sour', [line('gin')]),
				]),
			).toEqual([[120, 150, 'ml', false]]);
		});

		it('totals each unit apart, and an optional amount apart from a required one', () => {
			expect(
				totalsOf('orange-bitters', [
					pick('Fizz', [
						line('orange-bitters'),
						line('orange-bitters', {
							amount: 2,
							unit: named('dashes'),
						}),
					]),
					pick('Sour', [
						line('orange-bitters', {
							isOptional: true,
						}),
					]),
				]),
			).toEqual([
				[30, null, 'ml', false],
				[2, null, 'dashes', false],
				[30, null, 'ml', true],
			]);
		});

		it('totals an ingredient one recipe names twice', () => {
			expect(totalsOf('gin', [pick('Fizz', [line('gin'), line('gin')])])).toEqual([
				[60, null, 'ml', false],
			]);
		});

		it('counts Water', () => {
			expect(totalsOf('water', [pick('Toddy', [line('water')])])).toEqual([
				[30, null, 'ml', false],
			]);
		});
	});

	describe('where an ingredient stands', () => {
		function statusOf(
			ingredientId: string,
			lines: RecipeLine[],
			shelf: string[] = [],
			runningLow: string[] = [],
		) {
			return plan([pick('Fizz', lines)], shelf, runningLow)
				.amounts.get(ingredientId)!
				.map((total) => total.status);
		}

		const OPTIONAL = {
			isOptional: true,
		};

		it('is to buy when a pick lacks it, the optional amount of it too', () => {
			expect(statusOf('gin', [line('gin'), line('gin', OPTIONAL)])).toEqual(['buy', 'buy']);
		});

		it('is not on your shelf when only optional and lacking', () => {
			expect(statusOf('gin', [line('gin', OPTIONAL)])).toEqual(['notOnShelf']);
		});

		it('is on your shelf when its bottle or a stand-in is', () => {
			expect(statusOf('gin', [line('gin')], ['gin'])).toEqual(['onShelf']);

			expect(statusOf('lemon-juice', [line('lemon-juice', OPTIONAL)], ['lemon'])).toEqual([
				'onShelf',
			]);
		});

		it('takes Water as there, optional or not', () => {
			expect(statusOf('water', [line('water'), line('water', OPTIONAL)])).toEqual([
				'onShelf',
				'onShelf',
			]);
		});

		it('goes by the bottle that fills it: a low Lemon is what makes Lemon juice', () => {
			expect(statusOf('lemon-juice', [line('lemon-juice')], ['lemon'], ['lemon'])).toEqual([
				'runningLow',
			]);

			expect(
				statusOf('lemon-juice', [line('lemon-juice')], ['lemon', 'lemon-juice'], ['lemon']),
			).toEqual(['onShelf']);
		});

		it('says an optional one is running low too', () => {
			expect(statusOf('gin', [line('gin', OPTIONAL)], ['gin'], ['gin'])).toEqual(['runningLow']);
		});

		it('is to buy, not running low, once the low bottle is out', () => {
			expect(statusOf('gin', [line('gin')], [], ['gin'])).toEqual(['buy']);
		});
	});

	describe('what to prepare', () => {
		const COUPE = named('Coupe');
		const ROCKS = named('Rocks');
		const STIR = named('Stir');

		const { glasses, methods, garnishes, batches } = plan([
			pick('Alaska', [line('gin')], {
				glass: COUPE,
				method: STIR,
				garnish: 'Lemon twist',
				servings: 2,
			}),
			// Upstream leaves some garnishes blank: Sidecar, Angel Face.
			pick('Fizz', [line('gin')], {
				glass: ROCKS,
				garnish: '',
			}),
			pick('Sour', [line('lemon-juice')], {
				glass: COUPE,
				method: STIR,
				servings: 3,
			}),
			pick('Toddy', [line('water')]),
		]);

		it('adds up the servings per glass and per method, leaving out a pick without one', () => {
			expect([...glasses.values()]).toEqual([
				{
					name: COUPE,
					count: 5,
				},
				{
					name: ROCKS,
					count: 1,
				},
			]);

			expect([...methods.values()]).toEqual([
				{
					name: STIR,
					count: 5,
				},
			]);
		});

		it('lists the picks with a garnish', () => {
			expect(garnishes.map(({ cocktail, servings }) => [cocktail.garnish, servings])).toEqual([
				['Lemon twist', 2],
			]);
		});

		// Which picks can be bottled: batch.test.ts.
		it('lists the picks to bottle before the party', () => {
			expect(batches.map((batch) => batch.cocktail.name)).toEqual(['Alaska']);
		});
	});
});
