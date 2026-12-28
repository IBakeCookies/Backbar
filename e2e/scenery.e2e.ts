/* Scenery with a hard edge or a light of its own is drawn where no content sits
   over it: a whole moon in the gutter beside the column, a band of light in the
   gap between the bar and the page's first line. STYLE.md, the scenery gutter. */

import { expect, test, type Page } from '@playwright/test';
import { PHONE } from '#e2e/cocktail-page.ts';
import { openWithTheme } from '#e2e/theme.ts';

async function getBox(page: Page, selector: string) {
	const box = await page.locator(selector).first().boundingBox();

	if (!box) throw new Error(`${selector} is not drawn`);

	return {
		top: box.y,
		bottom: box.y + box.height,
		left: box.x,
		right: box.x + box.width,
	};
}

test.describe('on a screen with room beside the column', () => {
	const viewport = {
		width: 1888,
		height: 900,
	};

	test.use({
		viewport,
	});

	for (const [theme, moon] of [
		['moonphase', '.theme-helper-2'],
		['eclipse', '.theme-helper-1'],
	]) {
		test(`${theme} draws its whole moon there`, async ({ page }) => {
			await openWithTheme(page, theme);

			const box = await getBox(page, `.theme-scenery ${moon}`);
			const header = await getBox(page, 'header');
			const card = await getBox(page, 'main .card-shell');

			expect(box.top).toBeGreaterThanOrEqual(header.bottom);
			expect(box.left).toBeGreaterThanOrEqual(card.right);
			expect(box.right).toBeLessThanOrEqual(viewport.width);
			expect(box.bottom).toBeLessThanOrEqual(viewport.height);
		});
	}
});

// The bar is taller on a phone, where its links wrap to a line of their own.
for (const [device, viewport] of [
	[
		'laptop',
		{
			width: 1440,
			height: 900,
		},
	],
	['phone', PHONE],
] as const) {
	test.describe(`on a ${device}`, () => {
		test.use({
			viewport,
		});

		for (const [theme, light] of [
			['cathedral', 'the window’s light'],
			['eclipse', 'the moon’s limb'],
		]) {
			test(`${theme} draws ${light} between the bar and the page`, async ({ page }) => {
				await openWithTheme(page, theme);

				const box = await getBox(page, '.theme-scenery .theme-helper-1');
				const header = await getBox(page, 'header');
				const content = await getBox(page, 'main > *');

				expect(box.top).toBeGreaterThanOrEqual(header.bottom);
				expect(box.bottom).toBeLessThanOrEqual(content.top);
			});
		}
	});
}

// The error page has no bar, so what hangs under one hangs from the screen's edge.
for (const theme of ['cathedral', 'eclipse']) {
	test(`${theme} draws its light at the top of the error page`, async ({ page }) => {
		await openWithTheme(page, theme, '/no-such-page');

		const box = await getBox(page, '.theme-scenery .theme-helper-1');

		expect(box.top).toBe(0);
	});
}
