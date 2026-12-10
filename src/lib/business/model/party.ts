/** Picks outlive catalogue updates and hand edits: keep every pick of a cocktail the catalogue still has, with whole servings of at least one; the last of a cocktail picked twice wins. */
export function resolveParty(stored: unknown, cocktailIds: ReadonlySet<string>) {
	const party = new Map<string, number>();

	if (!Array.isArray(stored)) return party;

	for (const entry of stored) {
		if (typeof entry !== 'object' || entry === null) continue;

		const { cocktailId, servings } = entry as Record<string, unknown>;

		if (
			typeof cocktailId === 'string' &&
			cocktailIds.has(cocktailId) &&
			typeof servings === 'number' &&
			Number.isInteger(servings) &&
			servings >= 1
		) {
			party.set(cocktailId, servings);
		}
	}

	return party;
}
