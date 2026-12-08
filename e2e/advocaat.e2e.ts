/* A user who likes advocaat can tick it on /shelf and see the cocktails it
   makes: Snowball, Fluffy Duck and Bombardino. Bar Assistant's data has none of
   them, so they are our own, with no photo. */

import { expect, test } from '@playwright/test';
import { stockShelf } from '#e2e/browser-storage.ts';

const SNOWBALL_SHELF = ['advocaat', 'lemon-soda', 'lime-cordial'];

test('Advocaat is on the shelf to tick', async ({ page }) => {
	await page.goto('/shelf');

	await expect(
		page.getByRole('checkbox', {
			name: /^Advocaat\b/,
		}),
	).toBeVisible();
});

test('in German, Advocaat is Eierlikör', async ({ page }) => {
	await page.goto('/de/shelf');

	await expect(
		page.getByRole('checkbox', {
			name: /^Eierlikör\b/,
		}),
	).toBeVisible();
});

test('with Advocaat, lemonade and lime cordial, the Snowball is ready', async ({ page }) => {
	await stockShelf(page, SNOWBALL_SHELF);
	await page.goto('/cocktails');

	await expect(
		page
			.getByRole('region', {
				name: /^Ready now\b/,
			})
			.getByRole('heading', {
				name: 'Snowball',
				exact: true,
			}),
	).toBeVisible();
});

test('the Snowball, which has no photo, shows no broken image', async ({ page }) => {
	await stockShelf(page, SNOWBALL_SHELF);
	await page.goto('/cocktails');

	const snowball = page.getByRole('article').filter({
		has: page.getByRole('heading', {
			name: 'Snowball',
			exact: true,
		}),
	});

	await expect(snowball).toBeVisible();

	await expect(snowball.locator('img')).toHaveCount(0);
});
