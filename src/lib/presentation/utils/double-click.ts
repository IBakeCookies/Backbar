/** A click handler that runs on a double-click's first click only: by the second, its row has left and the next one moved up, or the button does the opposite. */
export function onFirstClick(run: () => void) {
	return (event: MouseEvent) => {
		if (event.detail <= 1) run();
	};
}

/** For a link that takes a gone button's place: the double-click that pressed the button does not open it. */
export function onLinkClick(event: MouseEvent) {
	if (event.detail > 1) event.preventDefault();
}
