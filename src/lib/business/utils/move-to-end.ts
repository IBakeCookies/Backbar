/** The items with those `isMoved` picks after the rest, each part in the order it had. */
export function moveItemsToEnd<T>(items: readonly T[], isMoved: (item: T) => boolean): T[] {
	return [...items.filter((item) => !isMoved(item)), ...items.filter((item) => isMoved(item))];
}
