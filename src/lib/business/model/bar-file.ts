import type { MadeEntry } from '#lib/data/type/made-entry.ts';
import type { OwnCocktail } from '#lib/data/type/own-cocktail.ts';
import type { Rating } from '#lib/data/type/rating.ts';
import { formatLocalDay } from '#lib/business/utils/day.ts';

const APP = 'backbar';
const VERSION = 6;
// From before the running-low marks, then the made log, then the party list: still imported, and
// each empties what it lacks, as an import replaces the whole bar.
const MARKLESS_VERSION = 5;
const MADELESS_VERSION = 4;
const PARTYLESS_VERSION = 3;

/** The bar as a file another browser imports, named for the day it was exported. */
export function writeBarFile(
	shelf: Iterable<string>,
	ratings: ReadonlyMap<string, Rating>,
	ownCocktails: OwnCocktail[],
	notes: ReadonlyMap<string, string>,
	party: ReadonlyMap<string, number>,
	madeLog: readonly MadeEntry[],
	runningLow: readonly string[],
	now: number,
): File {
	const content = JSON.stringify(
		{
			app: APP,
			version: VERSION,
			shelf: [...shelf],
			ratings: [...ratings].map(([cocktailId, rating]) => ({
				cocktailId,
				rating,
			})),
			cocktails: ownCocktails,
			notes: [...notes].map(([cocktailId, note]) => ({
				cocktailId,
				note,
			})),
			party: [...party].map(([cocktailId, servings]) => ({
				cocktailId,
				servings,
			})),
			made: madeLog,
			runningLow,
		},
		null,
		'\t',
	);

	return new File([content], `backbar-${formatLocalDay(now)}.json`, {
		type: 'application/json',
	});
}

/** The file's lists, for the resolvers to validate; undefined for a file that is not a Backbar bar. */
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
		cocktails,
		notes,
		party: givenParty,
		made: givenMadeLog,
		runningLow: givenRunningLow,
	};
}
