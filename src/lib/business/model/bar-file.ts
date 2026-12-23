import type { Bar } from '#lib/data/type/bar.ts';
import { formatLocalDay } from '#lib/business/utils/day.ts';

const APP = 'backbar';
const VERSION = 6;
// From before the running-low marks, then the made log, then the party list: still imported, and
// each empties what it lacks, as an import replaces the whole bar.
const MARKLESS_VERSION = 5;
const MADELESS_VERSION = 4;
const PARTYLESS_VERSION = 3;

/** The bar as a file another browser imports, named for the day it was exported. */
export function writeBarFile(bar: Bar, now: number): File {
	const content = JSON.stringify(
		{
			app: APP,
			version: VERSION,
			shelf: bar.shelf,
			ratings: [...bar.ratings].map(([cocktailId, rating]) => ({
				cocktailId,
				rating,
			})),
			cocktails: bar.ownCocktails,
			notes: [...bar.notes].map(([cocktailId, note]) => ({
				cocktailId,
				note,
			})),
			party: [...bar.party].map(([cocktailId, servings]) => ({
				cocktailId,
				servings,
			})),
			made: bar.madeLog,
			runningLow: bar.runningLow,
		},
		null,
		'\t',
	);

	return new File([content], `backbar-${formatLocalDay(now)}.json`, {
		type: 'application/json',
	});
}

/** The file's lists, for `resolveBar` to check; undefined for a file that is not a Backbar bar. */
export function readBarFile(text: string) {
	let file: unknown;

	try {
		file = JSON.parse(text);
	} catch {
		return undefined;
	}

	if (typeof file !== 'object' || file === null) return undefined;

	const { app, version, shelf, ratings, cocktails, notes, party, made, runningLow } =
		file as Record<string, unknown>;

	// A newer version may hold what this build cannot read; version 1 has no cocktails, version 2 no notes.
	if (
		app !== APP ||
		(version !== VERSION &&
			version !== MARKLESS_VERSION &&
			version !== MADELESS_VERSION &&
			version !== PARTYLESS_VERSION)
	) {
		return undefined;
	}

	const givenParty = version === PARTYLESS_VERSION ? [] : party;
	const givenMadeLog = version === VERSION || version === MARKLESS_VERSION ? made : [];
	const givenRunningLow = version === VERSION ? runningLow : [];

	// Refused, not read as empty: an import replaces the bar, so it would empty it.
	if (
		!Array.isArray(shelf) ||
		!Array.isArray(ratings) ||
		!Array.isArray(cocktails) ||
		!Array.isArray(notes) ||
		!Array.isArray(givenParty) ||
		!Array.isArray(givenMadeLog) ||
		!Array.isArray(givenRunningLow)
	) {
		return undefined;
	}

	return {
		shelf,
		ratings,
		ownCocktails: cocktails,
		notes,
		party: givenParty,
		madeLog: givenMadeLog,
		runningLow: givenRunningLow,
	};
}
