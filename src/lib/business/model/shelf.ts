/** The shelf outlives catalogue updates and hand edits: keep only ids the catalogue still has. */
export function resolveShelf(stored: unknown, ingredientIds: ReadonlySet<string>): string[] {
	if (!Array.isArray(stored)) return [];

	return stored.filter(
		(entry): entry is string => typeof entry === 'string' && ingredientIds.has(entry),
	);
}
