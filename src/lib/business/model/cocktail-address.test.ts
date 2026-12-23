/* /cocktails keeps its search and filter in the address, which anyone can
   edit: a value the app does not know drops out, a repeated one counts once,
   one strength at most, and an address written from the filter reads back as
   the same filter. */

import { describe, expect, it } from 'vitest';
import { readCocktailAddress, writeCocktailAddress } from '#lib/business/model/cocktail-address.ts';

const INGREDIENT_IDS = new Set(['gin', 'lime-juice']);

function read(search: string) {
	return readCocktailAddress(new URLSearchParams(search), INGREDIENT_IDS);
}

describe('readCocktailAddress', () => {
	it('reads the search and every list', () => {
		expect(read('?q=sour&with=gin&without=lime-juice&strength=weak&taste=sour&taste=dry')).toEqual({
			query: 'sour',
			filter: {
				withIds: ['gin'],
				withoutIds: ['lime-juice'],
				strengths: ['weak'],
				tastes: ['sour', 'dry'],
			},
		});
	});

	it('drops a value it does not know', () => {
		expect(read('?with=unicorn-tears&strength=extreme&taste=umami').filter).toEqual({
			withIds: [],
			withoutIds: [],
			strengths: [],
			tastes: [],
		});
	});

	// The filter offers one strength; a hand-made address can name more.
	it('keeps the first of several strengths', () => {
		expect(read('?strength=extreme&strength=weak&strength=strong').filter.strengths).toEqual([
			'weak',
		]);
	});

	it('counts a repeated value once', () => {
		expect(read('?with=gin&with=gin&taste=sour&taste=sour').filter).toEqual({
			withIds: ['gin'],
			withoutIds: [],
			strengths: [],
			tastes: ['sour'],
		});
	});
});

describe('writeCocktailAddress', () => {
	it('writes nothing set as no search at all', () => {
		expect(
			writeCocktailAddress('', {
				withIds: [],
				withoutIds: [],
				strengths: [],
				tastes: [],
			}),
		).toBe('');
	});

	it('writes an address that reads back as the same search and filter', () => {
		const filter = {
			withIds: ['gin', 'lime-juice'],
			withoutIds: [],
			strengths: ['strong' as const],
			tastes: ['bitter' as const],
		};

		expect(read(writeCocktailAddress('negroni', filter))).toEqual({
			query: 'negroni',
			filter,
		});
	});
});
