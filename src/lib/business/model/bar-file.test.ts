/* A bar file read back is the bar written. One from an older Backbar empties the
   lists it is too old to have; one whose lists are not all there is refused, since
   an import replaces the bar (the flow: e2e/bar-backup.e2e.ts). */

import type { Bar } from '#lib/data/type/bar.ts';
import { describe, expect, it } from 'vitest';
import { readBarFile, writeBarFile } from '#lib/business/model/bar-file.ts';

const SOUR = {
	id: 'own-sour',
	name: 'House sour',
	instructions: 'Shake.',
	method: {
		en: 'Shake',
		de: 'Shaken',
	},
	lines: [],
};

const MADE = {
	id: 'made-1',
	cocktailId: 'gimlet',
	madeAt: 1_765_000_000_000,
};

// Each list differs from every other, so one written in another's place shows.
const BAR: Bar = {
	shelf: ['gin', 'campari'],
	ratings: new Map([['negroni', 'like']]),
	ownCocktails: [SOUR],
	notes: new Map([['margarita', 'Less lime.']]),
	party: new Map([['daiquiri', 3]]),
	madeLog: [MADE],
	runningLow: ['vodka'],
};

const FILE = {
	app: 'backbar',
	version: 6,
	shelf: ['gin', 'campari'],
	ratings: [
		{
			cocktailId: 'negroni',
			rating: 'like',
		},
	],
	cocktails: [SOUR],
	notes: [
		{
			cocktailId: 'margarita',
			note: 'Less lime.',
		},
	],
	party: [
		{
			cocktailId: 'daiquiri',
			servings: 3,
		},
	],
	made: [MADE],
	runningLow: ['vodka'],
};

const READ = {
	shelf: FILE.shelf,
	ratings: FILE.ratings,
	ownCocktails: FILE.cocktails,
	notes: FILE.notes,
	party: FILE.party,
	madeLog: FILE.made,
	runningLow: FILE.runningLow,
};

function read(change: Record<string, unknown> = {}) {
	return readBarFile(
		JSON.stringify({
			...FILE,
			...change,
		}),
	);
}

describe('writeBarFile', () => {
	it('writes each list under its own name', async () => {
		const file = writeBarFile(BAR, new Date(2026, 11, 3).getTime());

		expect(file.name).toBe('backbar-2026-12-03.json');
		expect(JSON.parse(await file.text())).toEqual(FILE);
	});
});

describe('readBarFile', () => {
	it('hands each list back under the bar’s name for it', () => {
		expect(read()).toEqual(READ);
	});

	it.each([
		[5, ['runningLow']],
		[4, ['runningLow', 'made']],
		[3, ['runningLow', 'made', 'party']],
	])('reads version %i, empty where it is too old: %j', (version, missing) => {
		const file = Object.fromEntries(missing.map((list) => [list, undefined]));

		expect(
			read({
				...file,
				version,
			}),
		).toEqual({
			...READ,
			runningLow: [],
			madeLog: missing.includes('made') ? [] : READ.madeLog,
			party: missing.includes('party') ? [] : READ.party,
		});
	});

	it.each([1, 2, 7])('refuses version %i', (version) => {
		expect(
			read({
				version,
			}),
		).toBeUndefined();
	});

	it.each(['shelf', 'ratings', 'cocktails', 'notes', 'party', 'made', 'runningLow'])(
		'refuses a file without its %s',
		(list) => {
			expect(
				read({
					[list]: undefined,
				}),
			).toBeUndefined();
		},
	);

	it('refuses another app’s file', () => {
		expect(
			read({
				app: 'fallow',
			}),
		).toBeUndefined();
	});

	it.each(['gin, limes, sugar', 'null', '3'])('refuses %j, which holds no lists', (text) => {
		expect(readBarFile(text)).toBeUndefined();
	});
});
