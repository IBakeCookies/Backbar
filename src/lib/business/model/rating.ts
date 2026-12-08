import type { Rating } from '#lib/data/type/rating.ts';

// Total, so a new rating fails to compile until a stored one reads back.
const IS_RATING: Record<Rating, true> = {
	like: true,
	dislike: true,
};

/** Ratings outlive catalogue updates and hand edits: keep only a known rating of a cocktail the catalogue still has. */
export function resolveRatings(stored: unknown, cocktailIds: ReadonlySet<string>) {
	const ratings = new Map<string, Rating>();

	if (!Array.isArray(stored)) return ratings;

	for (const entry of stored) {
		if (typeof entry !== 'object' || entry === null) continue;

		const { cocktailId, rating } = entry as Record<string, unknown>;

		if (
			typeof cocktailId === 'string' &&
			cocktailIds.has(cocktailId) &&
			typeof rating === 'string' &&
			Object.hasOwn(IS_RATING, rating)
		) {
			ratings.set(cocktailId, rating as Rating);
		}
	}

	return ratings;
}
