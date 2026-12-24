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

/** Puts `href` in this page's place, so that Back from there skips it, however often in a row the page is there. */
export async function replacePage(href: string) {
	const navigation: Navigation | undefined = window.navigation;
	const entries = navigation?.entries().slice(0, navigation.currentEntry!.index + 1) ?? [];
	// A reload while mixing leaves the cocktail's page twice in a row.
	const first = entries[entries.findLastIndex((entry) => entry.url !== location.href) + 1];

	if (first?.sameDocument && first !== navigation?.currentEntry) {
		const popped = new Promise((resolve) => {
			addEventListener('popstate', resolve, {
				once: true,
			});
		});

		navigation!.traverseTo(first.key);
		await popped;
	}

	await goto(href, {
		replace: true,
	});
}
