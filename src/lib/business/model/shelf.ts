import { ASSUMED_INGREDIENT_ID } from '#lib/business/model/matching.ts';

/** The shelf outlives catalogue updates and hand edits: keep only ids the catalogue still has, and /shelf lists. */
export function resolveShelf(stored: unknown, ingredientIds: ReadonlySet<string>): string[] {
	if (!Array.isArray(stored)) return [];

	return stored.filter(
		(entry): entry is string =>
			typeof entry === 'string' && entry !== ASSUMED_INGREDIENT_ID && ingredientIds.has(entry),
	);
}
