let firstTarget: Element | null = null;

/**
 * The whole app's rule, on the root layout: a double-click's second click does nothing, nor does
 * any after it. By then a row has left and the next one moved up, a list that lay over the page
 * has closed, or the button does the opposite. A control marked `data-repeats` takes every click
 * that follows one of its own.
 */
export function ignoreRepeatedClick(event: MouseEvent) {
	const target = event.target as Element;

	// A click that only closes a menu lands on <html>, so the one after it is the first.
	if (event.detail <= 1 || firstTarget === document.documentElement) {
		firstTarget = target;

		return;
	}

	if (target.closest('[data-repeats]')?.contains(firstTarget)) return;

	event.preventDefault();
	event.stopPropagation();
}
