/**
 * Reload-free locale switching.
 *
 * Every non-base locale is a real route (`url` strategy → `/de/*`), so switching
 * language is a navigation, not a cookie write. goto() keeps it client-side and
 * the root layout keys the app subtree on the locale, so every m.*() message
 * re-resolves without blanking the app.
 *
 * The active locale is read back off `page.url` rather than tracked in module
 * state: the URL is the only thing that survives back/forward, a shared link and
 * SSR. `$app/navigation` is fine here — R5 forbids routing imports in
 * `business`, not in `presentation`.
 */

import type { TranslatableName } from '#lib/business/type/catalogue.ts';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import {
	extractLocaleFromUrl,
	getLocale,
	localizeHref,
	type Locale,
} from '#lib/paraglide/runtime.js';

/** The active locale as a reactive source (read `.value` in $derived/$effect). */
export const activeLocale = {
	get value(): Locale {
		return extractLocaleFromUrl(page.url.href) ?? getLocale();
	},
};

/** Switch the UI language in place — no page reload. */
export function switchLocale(locale: Locale) {
	if (locale === activeLocale.value) return;

	goto(
		localizeHref(page.url.pathname + page.url.search, {
			locale,
		}),
	);
}

/**
 * Each language's own name, identical in every UI locale. A total record, so
 * adding a locale fails to compile until its label is filled in.
 */
const LOCALE_LABEL: Record<Locale, string> = {
	en: 'English',
	de: 'Deutsch',
};

export const localeLabel = (locale: Locale) => LOCALE_LABEL[locale];

/** A catalogue name in the active locale; one without a translation yet reads in English. */
export function localizeName(name: TranslatableName): string {
	return name[activeLocale.value] ?? name.en;
}

/** Each id beside its name in the active locale, in that locale's name order. */
export function sortByLocalizedName(
	ids: readonly string[],
	getName: (id: string) => TranslatableName,
) {
	return ids
		.map((id) => ({
			id,
			name: localizeName(getName(id)),
		}))
		.toSorted((first, second) => first.name.localeCompare(second.name, activeLocale.value));
}

/** As sortByLocalizedName, the highest count first; a tie keeps name order. */
export function sortByCountThenLocalizedName(
	ids: readonly string[],
	getCount: (id: string) => number,
	getName: (id: string) => TranslatableName,
) {
	return sortByLocalizedName(ids, getName).toSorted(
		(first, second) => getCount(second.id) - getCount(first.id),
	);
}
