import { expect, test } from '@playwright/test';
import { openWithTheme } from '#e2e/theme.ts';

test('theme switch applies the chosen theme to <html>', async ({ page }) => {
	await page.goto('/');
	const html = page.locator('html');

	await page
		.getByRole('button', {
			name: 'Switch theme',
		})
		.click();

	await page
		.getByRole('menuitemradio', {
			name: 'Terminal',
		})
		.click();

	await expect(html).toHaveClass(/terminal/);
});

/* What the browser paints itself, such as an unticked box, follows `color-scheme`,
   never a token. Both halves run against the opposite OS setting. */
for (const { theme, scheme, system } of [
	{
		theme: 'noir',
		scheme: 'dark',
		system: 'light',
	},
	{
		theme: 'parchment',
		scheme: 'light',
		system: 'dark',
	},
] as const) {
	test.describe(`the ${theme} theme on a ${system} OS`, () => {
		test.use({
			colorScheme: system,
		});

		test(`has the browser draw its own controls ${scheme}`, async ({ page }) => {
			await openWithTheme(page, theme);

			await expect(page.locator('html')).toHaveCSS('color-scheme', scheme);
		});
	});
}

test('language switch moves between the unprefixed and the /de URL', async ({ page }) => {
	await page.goto('/');
	const html = page.locator('html');
	await expect(html).toHaveAttribute('lang', 'en');

	await page
		.getByRole('button', {
			name: 'Switch language',
		})
		.click();

	await page
		.getByRole('menuitemradio', {
			name: 'Deutsch',
		})
		.click();

	await expect(page).toHaveURL(/\/de\/?$/);
	await expect(html).toHaveAttribute('lang', 'de');

	await expect(
		page.getByRole('searchbox', {
			name: 'Alle Cocktails durchsuchen',
		}),
	).toBeVisible();

	// switch back — the trigger label is German now
	await page
		.getByRole('button', {
			name: 'Sprache wechseln',
		})
		.click();

	await page
		.getByRole('menuitemradio', {
			name: 'English',
		})
		.click();

	await expect(page).toHaveURL(/:\d+\/$/);
	await expect(html).toHaveAttribute('lang', 'en');

	await expect(
		page.getByRole('searchbox', {
			name: 'Search all cocktails',
		}),
	).toBeVisible();
});

test('/de is served German on a cold GET', async ({ page }) => {
	const response = await page.goto('/de');

	expect(response?.status()).toBe(200);
	await expect(page.locator('html')).toHaveAttribute('lang', 'de');

	await expect(
		page.getByRole('searchbox', {
			name: 'Alle Cocktails durchsuchen',
		}),
	).toBeVisible();
});

/* The root layout keys the app subtree on the locale, so a language switch
   recreates everything inside it. The theme store lives OUTSIDE that boundary
   (root +layout.svelte); owned by the keyed subtree, it would be rebuilt from
   the load-time cookie snapshot and reset a theme picked since page load. */
test('theme picked at runtime survives a language switch', async ({ page }) => {
	await page.context().addCookies([
		{
			name: 'theme',
			value: 'glass-dark',
			url: 'http://localhost:4173',
		},
	]);

	await page.goto('/');

	const html = page.locator('html');
	await expect(html).toHaveClass(/glass-dark/);

	await page
		.getByRole('button', {
			name: 'Switch theme',
		})
		.click();

	await page
		.getByRole('menuitemradio', {
			name: 'Terminal',
		})
		.click();

	await expect(html).toHaveClass(/terminal/);

	await page
		.getByRole('button', {
			name: 'Switch language',
		})
		.click();

	await page
		.getByRole('menuitemradio', {
			name: 'Deutsch',
		})
		.click();

	await expect(html).toHaveAttribute('lang', 'de');
	await expect(html).toHaveClass(/terminal/);
	await expect(html).not.toHaveClass(/glass-dark/);
});

/* Whole class tokens: a bare /backbar/ also matches `backbar-dark`. */
const backbarClass = /(^|\s)backbar(\s|$)/;
const backbarDarkClass = /(^|\s)backbar-dark(\s|$)/;

test.describe('light-preferring first visit', () => {
	test.use({
		colorScheme: 'light',
	});

	test('gets the Backbar theme', async ({ page }) => {
		await page.goto('/');
		const html = page.locator('html');

		await expect(html).toHaveClass(backbarClass);
		await expect(html).not.toHaveClass(/(^|\s)dark(\s|$)/);
	});
});

/* First visit (no theme cookie) on a dark-preferring OS: app.html's pre-paint
   script must swap the SSR-stamped default theme's classes for the dark
   default's before first paint. */
test.describe('dark-preferring first visit', () => {
	test.use({
		colorScheme: 'dark',
	});

	test('gets Backbar Dark, not the light Backbar', async ({ page }) => {
		await page.goto('/');
		const html = page.locator('html');

		await expect(html).toHaveClass(backbarDarkClass);
		await expect(html).not.toHaveClass(backbarClass);
	});
});
