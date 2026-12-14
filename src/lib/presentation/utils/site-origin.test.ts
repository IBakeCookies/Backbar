import { describe, expect, it } from 'vitest';
import { getSiteOrigin } from '#lib/presentation/utils/site-origin.ts';

const PREVIEW = 'https://backbar-git-branch.vercel.app';

describe('getSiteOrigin', () => {
	it('prefers the production address over the one the request came in on', () => {
		expect(getSiteOrigin('https://backbar.example', PREVIEW)).toBe('https://backbar.example');
	});

	it('drops a trailing slash, which every address built on it would double', () => {
		expect(getSiteOrigin('https://backbar.example/', PREVIEW)).toBe('https://backbar.example');
	});

	it('falls back to the request origin when no production address is set', () => {
		expect(getSiteOrigin(undefined, PREVIEW)).toBe(PREVIEW);
	});

	it('reads an empty production address as unset', () => {
		expect(getSiteOrigin('', PREVIEW)).toBe(PREVIEW);
	});
});
