/* Every page credits the cocktail data to Bar Assistant, under its MIT licence. */

import { expect, test } from '@playwright/test';

for (const path of ['/', '/cocktails', '/shelf']) {
	test(`${path} credits the cocktail data to Bar Assistant`, async ({ page }) => {
		await page.goto(path);

		await expect(
			page.getByRole('contentinfo').getByRole('link', {
				name: /Bar Assistant/,
			}),
		).toHaveAttribute('href', 'https://github.com/bar-assistant/data');
	});
}
