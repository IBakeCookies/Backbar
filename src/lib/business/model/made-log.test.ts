// The "I made it" log: validated on read (src/lib/data/AGENTS.md, R4), Most made, and Not made in a while. Brief: e2e/made-it-log.e2e.ts.

import { describe, expect, it } from 'vitest';
import { listNotMadeInAWhile, rankMostMade, resolveMadeLog } from '#lib/business/model/made-log.ts';

const CATALOGUE_IDS = new Set(['gimlet', 'margarita', 'negroni']);
// Local time, as the app reads days in the user's own time zone.
const TODAY = new Date(2026, 11, 10, 12).getTime();

function made(cocktailId: string, madeAt: number, id = `${cocktailId}-${madeAt}`) {
	return {
		id,
		cocktailId,
		madeAt,
	};
}

/** Midday, `days` calendar days before TODAY. */
function daysAgo(days: number) {
	return new Date(2026, 11, 10 - days, 12).getTime();
}

describe('resolveMadeLog', () => {
	it('keeps every entry of a cocktail the catalogue has', () => {
		const log = [
			made('gimlet', daysAgo(3)),
			made('gimlet', daysAgo(1)),
			made('negroni', daysAgo(2)),
		];

		expect(resolveMadeLog(log, CATALOGUE_IDS)).toEqual(log);
	});

	it('drops the entry of a cocktail the catalogue no longer has', () => {
		expect(
			resolveMadeLog([made('gimlet', daysAgo(1)), made('retired-sour', daysAgo(1))], CATALOGUE_IDS),
		).toEqual([made('gimlet', daysAgo(1))]);
	});

	// 9e15 is finite but past the last time a Date can hold.
	it.each(['2026-12-10', null, Number.NaN, Number.POSITIVE_INFINITY, 9e15])(
		'drops an entry made at %o',
		(madeAt) => {
			expect(
				resolveMadeLog(
					[
						made('gimlet', daysAgo(1)),
						{
							id: 'bad',
							cocktailId: 'negroni',
							madeAt,
						},
					],
					CATALOGUE_IDS,
				),
			).toEqual([made('gimlet', daysAgo(1))]);
		},
	);

	it.each([
		null,
		'gimlet',
		{},
		{
			cocktailId: 'negroni',
			madeAt: TODAY,
		},
	])('drops %o, which is not an entry', (entry) => {
		expect(resolveMadeLog([made('gimlet', daysAgo(1)), entry], CATALOGUE_IDS)).toEqual([
			made('gimlet', daysAgo(1)),
		]);
	});

	// A hand-edited file can repeat an id; the store keeps one record per id.
	it('keeps the first of two entries with one id', () => {
		expect(
			resolveMadeLog(
				[made('gimlet', daysAgo(2), 'a'), made('negroni', daysAgo(1), 'a')],
				CATALOGUE_IDS,
			),
		).toEqual([made('gimlet', daysAgo(2), 'a')]);
	});

	it('reads anything but a list as no entries', () => {
		expect(
			resolveMadeLog(
				{
					gimlet: TODAY,
				},
				CATALOGUE_IDS,
			),
		).toEqual([]);
	});
});

describe('rankMostMade', () => {
	it('counts the times each cocktail was made, most first', () => {
		expect(
			rankMostMade([
				made('negroni', daysAgo(5)),
				made('gimlet', daysAgo(4)),
				made('gimlet', daysAgo(3)),
			]),
		).toEqual([
			{
				cocktailId: 'gimlet',
				count: 2,
			},
			{
				cocktailId: 'negroni',
				count: 1,
			},
		]);
	});

	it('keeps the five made most', () => {
		const log = ['a', 'b', 'c', 'd', 'e', 'f'].map((cocktailId, index) =>
			made(cocktailId, daysAgo(index)),
		);

		expect(rankMostMade(log)).toHaveLength(5);
	});

	it('breaks a tie for the one made last', () => {
		expect(
			rankMostMade([made('gimlet', daysAgo(5)), made('negroni', daysAgo(1))]).map(
				(row) => row.cocktailId,
			),
		).toEqual(['negroni', 'gimlet']);
	});
});

describe('listNotMadeInAWhile', () => {
	const READY = new Set(['gimlet', 'margarita', 'negroni']);

	function listIds(log: ReturnType<typeof made>[], ready: ReadonlySet<string> = READY) {
		return listNotMadeInAWhile(log, ready, TODAY).map((row) => row.cocktailId);
	}

	it('lists a cocktail last made 30 days ago, with that time', () => {
		expect(listNotMadeInAWhile([made('gimlet', daysAgo(30))], READY, TODAY)).toEqual([
			{
				cocktailId: 'gimlet',
				lastMadeAt: daysAgo(30),
			},
		]);
	});

	it('leaves out one made 29 days ago', () => {
		expect(listIds([made('gimlet', daysAgo(30)), made('negroni', daysAgo(29))])).toEqual([
			'gimlet',
		]);
	});

	it('goes by the last time a cocktail was made', () => {
		expect(
			listIds([
				made('gimlet', daysAgo(40)),
				made('gimlet', daysAgo(10)),
				made('negroni', daysAgo(30)),
			]),
		).toEqual(['negroni']);
	});

	it('leaves out a cocktail that is not ready', () => {
		expect(
			listIds([made('gimlet', daysAgo(30)), made('negroni', daysAgo(30))], new Set(['gimlet'])),
		).toEqual(['gimlet']);
	});

	it('lists the one made longest ago first', () => {
		expect(
			listIds([
				made('gimlet', daysAgo(35)),
				made('negroni', daysAgo(60)),
				made('margarita', daysAgo(31)),
			]),
		).toEqual(['negroni', 'gimlet', 'margarita']);
	});

	// 30 calendar days, though 22 hours short of 30 × 24 hours.
	it('counts calendar days, not 24-hour spans', () => {
		const lateOnTheDay = new Date(2026, 10, 10, 23).getTime();
		const earlyToday = new Date(2026, 11, 10, 1).getTime();

		expect(
			listNotMadeInAWhile([made('gimlet', lateOnTheDay)], READY, earlyToday).map(
				(row) => row.cocktailId,
			),
		).toEqual(['gimlet']);
	});

	it('lists a disliked one last among the five made longest ago', () => {
		// Alpha, made longest ago, is disliked; Foxtrot, made last, is the sixth.
		const ids = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'];

		expect(
			listNotMadeInAWhile(
				ids.map((id, index) => made(id, daysAgo(40 - index))),
				new Set(ids),
				TODAY,
				new Set(['alpha']),
			).map((row) => row.cocktailId),
		).toEqual(['bravo', 'charlie', 'delta', 'echo', 'alpha']);
	});
});
