// Validates stored notes on read (src/lib/data/AGENTS.md, R4).

import { describe, expect, it } from 'vitest';
import { resolveNotes } from '#lib/business/model/note.ts';

const CATALOGUE_IDS = new Set(['gimlet', 'margarita', 'negroni']);

describe('resolveNotes', () => {
	it('keeps every note of a cocktail the catalogue has, as written', () => {
		expect(
			resolveNotes(
				[
					{
						cocktailId: 'gimlet',
						note: ' Less sugar.\nPlymouth works better. ',
					},
					{
						cocktailId: 'negroni',
						note: 'Too bitter.',
					},
				],
				CATALOGUE_IDS,
			),
		).toEqual(
			new Map([
				['gimlet', ' Less sugar.\nPlymouth works better. '],
				['negroni', 'Too bitter.'],
			]),
		);
	});

	it('drops the note of a cocktail the catalogue no longer has', () => {
		expect(
			resolveNotes(
				[
					{
						cocktailId: 'gimlet',
						note: 'Less sugar.',
					},
					{
						cocktailId: 'retired-sour',
						note: 'Too sour.',
					},
				],
				CATALOGUE_IDS,
			),
		).toEqual(new Map([['gimlet', 'Less sugar.']]));
	});

	it('drops a note that is not text', () => {
		expect(
			resolveNotes(
				[
					{
						cocktailId: 'gimlet',
						note: 'Less sugar.',
					},
					{
						cocktailId: 'margarita',
						note: 7,
					},
					{
						cocktailId: 'negroni',
						note: null,
					},
				],
				CATALOGUE_IDS,
			),
		).toEqual(new Map([['gimlet', 'Less sugar.']]));
	});

	it('drops an entry that is not a note', () => {
		expect(
			resolveNotes(
				[
					{
						cocktailId: 'gimlet',
						note: 'Less sugar.',
					},
					7,
					null,
					'margarita',
					{
						note: 'Too bitter.',
					},
					{
						cocktailId: 7,
						note: 'Too bitter.',
					},
				],
				CATALOGUE_IDS,
			),
		).toEqual(new Map([['gimlet', 'Less sugar.']]));
	});

	it.each([
		undefined,
		null,
		'gimlet',
		{
			gimlet: 'Less sugar.',
		},
	])('reads %o as no notes', (stored) => {
		expect(resolveNotes(stored, CATALOGUE_IDS)).toEqual(new Map());
	});
});
