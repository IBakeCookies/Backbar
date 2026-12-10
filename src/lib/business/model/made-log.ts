import type { MadeEntry } from '#lib/data/type/made-entry.ts';
import { countLocalDays } from '#lib/business/utils/day.ts';
import { moveItemsToEnd } from '#lib/business/utils/move-to-end.ts';

const MOST_MADE_LIMIT = 5;
const NOT_MADE_LIMIT = 5;
const NOT_MADE_DAYS = 30;

/** Entries outlive catalogue updates and hand edits: keep each with a string id not seen before, a cocktail the catalogue still has and a time a Date can hold. */
export function resolveMadeLog(stored: unknown, cocktailIds: ReadonlySet<string>): MadeEntry[] {
	if (!Array.isArray(stored)) return [];

	const usedIds = new Set<string>();

	return stored.flatMap((entry: unknown) => {
		if (typeof entry !== 'object' || entry === null) return [];

		const { id, cocktailId, madeAt } = entry as Record<string, unknown>;

		if (
			typeof id !== 'string' ||
			usedIds.has(id) ||
			typeof cocktailId !== 'string' ||
			!cocktailIds.has(cocktailId) ||
			typeof madeAt !== 'number' ||
			Number.isNaN(new Date(madeAt).getTime())
		) {
			return [];
		}

		usedIds.add(id);

		return [
			{
				id,
				cocktailId,
				madeAt,
			},
		];
	});
}

/** Each cocktail made, with how many times and when last. */
export function tallyMadeLog(log: readonly MadeEntry[]) {
	return new Map(
		[...Map.groupBy(log, (entry) => entry.cocktailId)].map(([cocktailId, entries]) => [
			cocktailId,
			{
				count: entries.length,
				lastMadeAt: Math.max(...entries.map((entry) => entry.madeAt)),
			},
		]),
	);
}

/** The five cocktails made most; a tie goes to the one made last. */
export function rankMostMade(log: readonly MadeEntry[]) {
	return [...tallyMadeLog(log)]
		.toSorted(
			([, first], [, second]) => second.count - first.count || second.lastMadeAt - first.lastMadeAt,
		)
		.slice(0, MOST_MADE_LIMIT)
		.map(([cocktailId, { count }]) => ({
			cocktailId,
			count,
		}));
}

/** At most five ready cocktails last made 30 or more calendar days before `now`: a disliked one last, then made longest ago first. */
export function listNotMadeInAWhile(
	log: readonly MadeEntry[],
	readyIds: ReadonlySet<string>,
	now: number,
	dislikedIds: ReadonlySet<string> = new Set(),
) {
	return moveItemsToEnd(
		[...tallyMadeLog(log)]
			.filter(
				([cocktailId, { lastMadeAt }]) =>
					readyIds.has(cocktailId) && countLocalDays(lastMadeAt, now) >= NOT_MADE_DAYS,
			)
			.toSorted(([, first], [, second]) => first.lastMadeAt - second.lastMadeAt),
		([cocktailId]) => dislikedIds.has(cocktailId),
	)
		.slice(0, NOT_MADE_LIMIT)
		.map(([cocktailId, { lastMadeAt }]) => ({
			cocktailId,
			lastMadeAt,
		}));
}
