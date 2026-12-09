/* Picking at random reaches every item of the list it is given: the random
   source's lowest value gives the first, its highest the last. */

import { describe, expect, it } from 'vitest';
import { pickRandomItem } from '#lib/business/utils/random.ts';

const ITEMS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

describe('pickRandomItem', () => {
	it('picks the first item when the random source gives 0', () => {
		expect(pickRandomItem(ITEMS, () => 0)).toBe('a');
	});

	it('picks the last item when the random source gives just under 1', () => {
		expect(pickRandomItem(ITEMS, () => 0.999_999)).toBe('h');
	});
});
