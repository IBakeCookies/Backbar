// Validates stored ratings on read (src/lib/data/AGENTS.md, R4).

import { describe, expect, it } from 'vitest';
import { resolveRatings } from '#lib/business/model/rating.ts';

const CATALOGUE_IDS = new Set(['gimlet', 'margarita', 'negroni']);

describe('resolveRatings', () => {
	it('keeps every rating of a cocktail the catalogue has', () => {
		expect(
			resolveRatings(
				[
					{
						cocktailId: 'gimlet',
						rating: 'like',
					},
					{
						cocktailId: 'negroni',
						rating: 'dislike',
					},
				],
				CATALOGUE_IDS,
			),
		).toEqual(
			new Map([
				['gimlet', 'like'],
				['negroni', 'dislike'],
			]),
		);
	});

	it('drops the rating of a cocktail the catalogue no longer has', () => {
		expect(
			resolveRatings(
				[
					{
						cocktailId: 'gimlet',
						rating: 'like',
					},
					{
						cocktailId: 'retired-sour',
						rating: 'dislike',
					},
				],
				CATALOGUE_IDS,
			),
		).toEqual(new Map([['gimlet', 'like']]));
	});

	it('drops a rating that is neither like nor dislike', () => {
		expect(
			resolveRatings(
				[
					{
						cocktailId: 'gimlet',
						rating: 'like',
					},
					{
						cocktailId: 'margarita',
						rating: 'love',
					},
					{
						cocktailId: 'negroni',
						rating: null,
					},
				],
				CATALOGUE_IDS,
			),
		).toEqual(new Map([['gimlet', 'like']]));
	});

	it('drops an entry that is not a rating', () => {
		expect(
			resolveRatings(
				[
					{
						cocktailId: 'gimlet',
						rating: 'like',
					},
					7,
					null,
					'margarita',
					{
						rating: 'dislike',
					},
					{
						cocktailId: 7,
						rating: 'dislike',
					},
				],
				CATALOGUE_IDS,
			),
		).toEqual(new Map([['gimlet', 'like']]));
	});

	it.each([
		undefined,
		null,
		'gimlet',
		{
			gimlet: 'like',
		},
	])('reads %o as no ratings', (stored) => {
		expect(resolveRatings(stored, CATALOGUE_IDS)).toEqual(new Map());
	});
});
