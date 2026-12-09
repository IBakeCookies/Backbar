/** Notes outlive catalogue updates and hand edits: keep, as written, every text note of a cocktail the catalogue still has. */
export function resolveNotes(stored: unknown, cocktailIds: ReadonlySet<string>) {
	const notes = new Map<string, string>();

	if (!Array.isArray(stored)) return notes;

	for (const entry of stored) {
		if (typeof entry !== 'object' || entry === null) continue;

		const { cocktailId, note } = entry as Record<string, unknown>;

		if (typeof cocktailId === 'string' && cocktailIds.has(cocktailId) && typeof note === 'string') {
			notes.set(cocktailId, note);
		}
	}

	return notes;
}
