/** Keeps the first item of each key, in the items' order. */
export function removeDuplicatesByKey<T>(items: readonly T[], getKey: (item: T) => string): T[] {
	return [...Map.groupBy(items, getKey).values()].map(([first]) => first);
}
