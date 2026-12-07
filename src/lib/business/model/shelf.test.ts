// Validates a stored shelf on read (src/lib/data/AGENTS.md, R4).

import { describe, expect, it } from 'vitest';
import { resolveShelf } from '#lib/business/model/shelf.ts';

const CATALOGUE_IDS = new Set(['gin', 'lime', 'light-rum', 'water']);

describe('resolveShelf', () => {
	it('keeps every id the catalogue has', () => {
		expect(resolveShelf(['gin', 'lime'], CATALOGUE_IDS)).toEqual(['gin', 'lime']);
	});

	it('drops an id the catalogue no longer has', () => {
		expect(resolveShelf(['gin', 'retired-gin'], CATALOGUE_IDS)).toEqual(['gin']);
	});

	it('drops water, which /shelf no longer lists to untick', () => {
		expect(resolveShelf(['gin', 'water'], CATALOGUE_IDS)).toEqual(['gin']);
	});

	it('drops an entry that is not an id', () => {
		expect(
			resolveShelf(
				[
					'gin',
					7,
					null,
					{
						id: 'lime',
					},
				],
				CATALOGUE_IDS,
			),
		).toEqual(['gin']);
	});

	it.each([
		undefined,
		null,
		'gin',
		{
			gin: true,
		},
	])('reads %o as an empty shelf', (stored) => {
		expect(resolveShelf(stored, CATALOGUE_IDS)).toEqual([]);
	});
});
