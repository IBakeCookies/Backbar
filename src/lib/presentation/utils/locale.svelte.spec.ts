import { describe, expect, it, vi } from 'vitest';
import { activeLocale, localeLabel } from '#lib/presentation/utils/locale.svelte.ts';

const mock = vi.hoisted(() => ({
	url: new URL('http://localhost/'),
}));

vi.mock('$app/state', () => ({
	page: {
		get url() {
			return mock.url;
		},
	},
}));

describe('locale', () => {
	it.each([
		['http://localhost/', 'en'],
		['http://localhost/bar', 'en'],
		['http://localhost/de', 'de'],
		['http://localhost/de/bar', 'de'],
	])('reads %s as the %s locale', (url, locale) => {
		mock.url = new URL(url);

		expect(activeLocale.value).toBe(locale);
	});

	// Readable to whoever needs to switch away from a language they cannot read.
	it('names each language in its own language', () => {
		mock.url = new URL('http://localhost/de');

		expect(localeLabel('en')).toBe('English');
		expect(localeLabel('de')).toBe('Deutsch');
	});
});
