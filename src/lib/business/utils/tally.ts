/**
 * The `limit` keys that the most items share, each with its first item and how many share it;
 * a tie goes to the lower key, so the order never depends on the runtime locale.
 */
export function tallyTop<T>(items: readonly T[], getKey: (item: T) => string, limit: number) {
	return [...Map.groupBy(items, getKey)]
		.toSorted(
			([firstKey, firstItems], [secondKey, secondItems]) =>
				secondItems.length - firstItems.length || (firstKey < secondKey ? -1 : 1),
		)
		.slice(0, limit)
		.map(([, keyItems]) => ({
			item: keyItems[0],
			count: keyItems.length,
		}));
}
