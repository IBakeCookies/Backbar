import { moveItemsToEnd } from '#lib/business/utils/move-to-end.ts';

const SUGGESTION_LIMIT = 6;

/** What a picker offers: the items `isStart` picks first, each part in the order it had, cut to `SUGGESTION_LIMIT`. */
export function pickSuggestions<T>(items: readonly T[], isStart: (item: T) => boolean): T[] {
	return moveItemsToEnd(items, (item) => !isStart(item)).slice(0, SUGGESTION_LIMIT);
}
