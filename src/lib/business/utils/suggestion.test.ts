/* A picker offers the items that start with what was typed first, then the
   rest, each part in the order it had, six at most. */

import { describe, expect, it } from 'vitest';
import { pickSuggestions } from '#lib/business/utils/suggestion.ts';

function isEven(number: number) {
	return number % 2 === 0;
}

describe('pickSuggestions', () => {
	it('offers the start picks first, each part in the order it had', () => {
		expect(pickSuggestions([1, 2, 3, 4], isEven)).toEqual([2, 4, 1, 3]);
	});

	it('offers six at most', () => {
		expect(pickSuggestions([1, 3, 5, 7, 9, 11, 13], isEven)).toHaveLength(6);
	});

	it('offers a start pick from past the sixth place', () => {
		expect(pickSuggestions([1, 3, 5, 7, 9, 11, 12], isEven)[0]).toBe(12);
	});
});
