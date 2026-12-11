import { localizeHref, type Locale } from '#lib/paraglide/runtime.js';

/** A path as served in a locale: `localizeHref('/')` gives `/de/`, which Kit redirects to `/de`. */
export const getLocalePath = (locale: Locale, path: string) =>
	localizeHref(path, {
		locale,
	}).replace(/(.)\/$/, '$1');
