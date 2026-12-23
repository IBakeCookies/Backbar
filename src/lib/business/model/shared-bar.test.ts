/* A shared bar's link carries the host's bottles in its hash, which anyone
   can edit: a bottle the shelf cannot hold drops out, a repeated one counts
   once, and only a hash that names a shelf at all is a visit. */

import { describe, expect, it } from 'vitest';
import {
	hasSharedShelf,
	readSharedShelf,
	writeSharedShelf,
} from '#lib/business/model/shared-bar.ts';

const INGREDIENT_IDS = new Set(['gin', 'lime-juice', 'simple-syrup', 'water']);

function read(hash: string) {
	return readSharedShelf(hash, INGREDIENT_IDS);
}

describe('hasSharedShelf', () => {
	it('tells a shared link from an empty hash and a jump to a group on /shelf', () => {
		expect(hasSharedShelf('#shelf=gin')).toBe(true);
		expect(hasSharedShelf('')).toBe(false);
		expect(hasSharedShelf('#shelf-group-spirits')).toBe(false);
	});
});

describe('readSharedShelf', () => {
	it('is no visit when the hash names no shelf', () => {
		expect(read('#top')).toBeUndefined();
	});

	it('reads each shelf value as a bottle', () => {
		expect(read('#shelf=gin&shelf=lime-juice')).toEqual(['gin', 'lime-juice']);
	});

	it('drops a bottle the catalogue does not have', () => {
		expect(read('#shelf=gin&shelf=unicorn-tears')).toEqual(['gin']);
	});

	it('drops water, which no shelf holds', () => {
		expect(read('#shelf=gin&shelf=water')).toEqual(['gin']);
	});

	it('counts a repeated bottle once', () => {
		expect(read('#shelf=gin&shelf=gin')).toEqual(['gin']);
	});

	it('is a visit to an empty bar when it knows none of the bottles', () => {
		expect(read('#shelf=unicorn-tears')).toEqual([]);
	});
});

describe('writeSharedShelf', () => {
	it('writes each bottle as a shelf value in the hash', () => {
		expect(writeSharedShelf(['gin', 'lime-juice'])).toBe('#shelf=gin&shelf=lime-juice');
	});

	it('writes no hash for an empty shelf, so its link is the plain Home', () => {
		expect(writeSharedShelf([])).toBe('');
	});
});
