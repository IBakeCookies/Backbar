/* Every page links to an imprint and a privacy policy, as German law asks of
   a public site: who runs Backbar and how to reach them, and what happens to
   a visitor's data — the bar stays in their browser; Vercel hosts the site
   and counts visits without cookies. In German at /de. */

import { expect, test } from '@playwright/test';
import { PHOTO_HOST } from '#e2e/cocktail-page.ts';

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

for (const path of ['/', '/cocktails', '/shelf', '/party']) {
	test(`${path} links to the imprint and the privacy policy`, async ({ page }) => {
		await page.goto(path);
		const footer = page.getByRole('contentinfo');

		await expect(
			footer.getByRole('link', {
				name: 'Imprint',
			}),
		).toHaveAttribute('href', '/imprint');

		await expect(
			footer.getByRole('link', {
				name: 'Privacy Policy',
			}),
		).toHaveAttribute('href', '/privacy');
	});
}

test('the German footer links to the German imprint', async ({ page }) => {
	await page.goto('/de');

	await expect(
		page.getByRole('contentinfo').getByRole('link', {
			name: 'Impressum',
		}),
	).toHaveAttribute('href', '/de/imprint');
});

test('the imprint names who runs Backbar', async ({ page }) => {
	await page.goto('/imprint');

	await expect(
		page.getByRole('heading', {
			level: 1,
			name: 'Imprint',
		}),
	).toBeVisible();

	await expect(page.getByText('Shadi Muma')).toBeVisible();
});

test('the imprint gives an address to write to', async ({ page }) => {
	await page.goto('/imprint');

	await expect(
		page.getByRole('link', {
			name: 'muma.shadi@gmail.com',
		}),
	).toHaveAttribute('href', 'mailto:muma.shadi@gmail.com');
});

test('the privacy policy says the bar stays in the browser', async ({ page }) => {
	await page.goto('/privacy');

	await expect(
		page.getByRole('heading', {
			level: 2,
			name: 'Your data stays in your browser',
		}),
	).toBeVisible();
});

test('the privacy policy names the analytics Backbar uses', async ({ page }) => {
	await page.goto('/privacy');

	await expect(
		page.getByRole('heading', {
			level: 2,
			name: 'Web analytics (Vercel Web Analytics)',
		}),
	).toBeVisible();
});

test('the privacy policy reads in German at /de/privacy', async ({ page }) => {
	await page.goto('/de/privacy');

	await expect(
		page.getByRole('heading', {
			level: 1,
			name: 'Datenschutzerklärung',
		}),
	).toBeVisible();
});
