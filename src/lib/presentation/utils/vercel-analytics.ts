import { page } from '$app/state';
import { inject, pageview } from '@vercel/analytics';
import { withoutHash } from '#lib/presentation/utils/url.ts';

/** Both Vercel scripts' `beforeSend`: they report the whole address, and a shared bar's hash carries its bottles. */
export function removeHashFromEvent<T extends { url: string }>(event: T): T {
	return {
		...event,
		url: withoutHash(event.url),
	};
}

/**
 * Vercel Web Analytics, wired the way its `/sveltekit` entry wires it — that
 * entry subscribes to `$app/stores`, which SvelteKit 3 removed
 * (vercel/analytics#221). Returns what to run inside an `$effect`: one page
 * view per path the visitor lands on.
 */
export function injectVercelAnalytics() {
	inject(
		{
			basePath: import.meta.env.VITE_VERCEL_OBSERVABILITY_BASEPATH,
			beforeSend: removeHashFromEvent,
			disableAutoTrack: true,
			framework: 'sveltekit',
		},
		import.meta.env.VITE_VERCEL_OBSERVABILITY_CLIENT_CONFIG,
	);

	let lastPath: string | undefined;

	return () => {
		const route = page.route.id;
		const path = page.url.pathname;

		// /cocktails rewrites its address on every keystroke; that is not a new view.
		if (!route || path === lastPath) return;

		lastPath = path;

		pageview({
			path,
			route,
		});
	};
}
