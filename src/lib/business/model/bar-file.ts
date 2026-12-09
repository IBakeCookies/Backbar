import type { OwnCocktail } from '#lib/data/type/own-cocktail.ts';
import type { Rating } from '#lib/data/type/rating.ts';
import { formatLocalDay } from '#lib/business/utils/day.ts';

const APP = 'backbar';
const VERSION = 3;

/** The bar as a file another browser imports, named for the day it was exported. */
export function writeBarFile(
	shelf: Iterable<string>,
	ratings: ReadonlyMap<string, Rating>,
	ownCocktails: OwnCocktail[],
	notes: ReadonlyMap<string, string>,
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

	const { app, version, shelf, ratings, cocktails, notes } = file as Record<string, unknown>;

	// A newer version may hold what this build cannot read; version 1 has no cocktails, version 2 no notes.
	if (app !== APP || version !== VERSION) return undefined;

	// Refused, not read as empty: an import replaces the bar, so it would empty it.
	if (
		!Array.isArray(shelf) ||
		!Array.isArray(ratings) ||
		!Array.isArray(cocktails) ||
		!Array.isArray(notes)
	) {
		return undefined;
	}

	return {
		shelf,
		ratings,
		cocktails,
		notes,
	};
}
