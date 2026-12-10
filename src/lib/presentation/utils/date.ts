import { activeLocale } from '#lib/presentation/utils/locale.svelte.ts';

/** A time's day in the page's locale: "Nov 10, 2026", "10. Nov. 2026". */
export function formatDate(time: number): string {
	return new Intl.DateTimeFormat(activeLocale.value, {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
	}).format(time);
}
