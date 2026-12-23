import { goto } from '$app/navigation';

/** Leaves this page for `href` so that Back from there skips it: back to the entry behind it when that is `href`, otherwise in its place. */
export function leavePage(href: string) {
	// Firefox before 147 and Safari before 26.2 have none.
	const navigation: Navigation | undefined = window.navigation;
	const previous = navigation?.entries()[navigation.currentEntry!.index - 1];

	// Another document would read the bar again, maybe before a save has landed.
	if (previous?.sameDocument && previous.url === new URL(href, location.href).href) {
		// By key, not history.back(): a second press must not go back twice.
		navigation.traverseTo(previous.key);

		return;
	}

	goto(href, {
		replace: true,
	});
}
