import { baseLocale, locales, localizeHref, type Locale } from '#lib/paraglide/runtime.js';

/** A path as served in a locale: `localizeHref('/')` gives `/de/`, which Kit redirects to `/de`. */
export const getLocalePath = (locale: Locale, path: string) =>
	localizeHref(path, {
		locale,
	}).replace(/(.)\/$/, '$1');

/** `path`'s absolute address in every locale, keyed by hreflang; x-default is the base locale's unprefixed one. */
export function getAlternateAddresses(origin: string, path: string) {
	const addresses = Object.fromEntries(
		locales.map((locale) => [locale, origin + getLocalePath(locale, path)]),
	) as Record<Locale, string>;

	return {
		...addresses,
		'x-default': addresses[baseLocale],
	};
}
