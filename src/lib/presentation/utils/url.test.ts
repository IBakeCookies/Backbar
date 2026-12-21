/* Vercel Analytics and Speed Insights report the page's whole address, hash
   included: their beforeSend drops the hash, so a shared bar's bottles
   (#shelf=…) never leave the browser, as the privacy page says. */

import { describe, expect, it } from 'vitest';
import { withoutHash } from '#lib/presentation/utils/url.ts';

describe('withoutHash', () => {
	it("drops the hash, which carries a shared bar's bottles", () => {
		expect(withoutHash('https://backbar.example/de/#shelf=gin&shelf=lime-juice')).toBe(
			'https://backbar.example/de/',
		);
	});

	it('keeps an address with no hash as it is', () => {
		expect(withoutHash('https://backbar.example/cocktails?q=sour')).toBe(
			'https://backbar.example/cocktails?q=sour',
		);
	});
});
