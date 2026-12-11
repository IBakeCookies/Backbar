/* Where a cocktail has no photo — always on the public site — its card, its
   page and its party row show a drawing of its glass: a coupe for a Gimlet, a
   lowball for a Negroni. A cocktail with no glass keeps the plain glass icon. */

import { expect, test, type Page } from '@playwright/test';
import { getCard, getSearchBox, PHOTO_HOST, PIXEL, READY_GIMLET } from '#e2e/cocktail-page.ts';
import { stockShelf } from '#e2e/browser-storage.ts';

function getGlass(shape: string) {
	return `[data-glass="${shape}"]`;
}

async function searchCocktails(page: Page, name: string) {
	await page.goto('/cocktails');
	await getSearchBox(page).fill(name);
}

test.describe('a cocktail card', () => {
	test('shows the cocktail’s glass when its photo cannot load', async ({ page }) => {
		await page.route(PHOTO_HOST, (route) => route.abort());
		await stockShelf(page, READY_GIMLET);
		await page.goto('/cocktails');

		await expect(getCard(page, 'Gimlet').locator(getGlass('coupe'))).toBeVisible();
	});

	// Snowball is our own entry, with no photo, as every cocktail on the public site.
	test('shows the glass of a cocktail with no photo', async ({ page }) => {
		await searchCocktails(page, 'snowball');

		await expect(getCard(page, 'Snowball').locator(getGlass('highball'))).toBeVisible();
	});

	test('a cocktail with no glass keeps the plain glass icon', async ({ page }) => {
		await page.route(PHOTO_HOST, (route) => route.abort());
		await searchCocktails(page, 'blue hawaii');

		await expect(getCard(page, 'Blue Hawaii').locator('.lucide-glass-water')).toBeVisible();
	});

	test('a cocktail whose photo loads shows the photo, not the glass', async ({ page }) => {
		await page.route(PHOTO_HOST, (route) =>
			route.fulfill({
				contentType: 'image/png',
				body: PIXEL,
			}),
		);

		await stockShelf(page, READY_GIMLET);
		await page.goto('/cocktails');
		await expect(getCard(page, 'Gimlet').locator('img')).toBeVisible();

		await expect(getCard(page, 'Gimlet').locator('[data-glass]')).toHaveCount(0);
	});
});

test('a cocktail’s page shows its glass when the photo cannot load', async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
	await page.goto('/cocktail/margarita');

	await expect(page.getByRole('figure').locator(getGlass('coupe'))).toBeVisible();
});

async function openPartyPick(page: Page, cocktailId: string, name: string) {
	await page.goto(`/cocktail/${cocktailId}`);

	await page
		.getByRole('button', {
			name: 'Add to party',
			exact: true,
		})
		.click();

	await page
		.getByRole('navigation', {
			name: 'Main',
		})
		.getByRole('link', {
			name: 'Party',
			exact: true,
		})
		.click();

	return page
		.getByRole('list', {
			name: 'Party list',
		})
		.getByRole('listitem')
		.filter({
			has: page.getByRole('link', {
				name,
				exact: true,
			}),
		});
}

test('a party pick shows its glass', async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
	const negroni = await openPartyPick(page, 'negroni', 'Negroni');

	await expect(negroni.locator(getGlass('lowball'))).toBeVisible();
});

/* The liquid in a glass drawing takes the drink's colour: a Negroni's is red,
   a White Russian's brown. A drink with no coloured ingredient keeps the
   theme's tint. */
test.describe('the liquid in a glass drawing', () => {
	function getLiquid(color: string) {
		return `[data-glass] [data-liquid="${color}"]`;
	}

	test.beforeEach(async ({ page }) => {
		await page.route(PHOTO_HOST, (route) => route.abort());
	});

	test('takes the drink’s colour on its card', async ({ page }) => {
		await searchCocktails(page, 'negroni');

		await expect(getCard(page, 'Negroni').locator(getLiquid('red'))).toBeVisible();
	});

	test('takes the stronger colour of a drink with two', async ({ page }) => {
		await searchCocktails(page, 'white russian');

		await expect(getCard(page, 'White Russian').locator(getLiquid('brown'))).toBeVisible();
	});

	test('a drink with no coloured ingredient keeps the theme’s tint', async ({ page }) => {
		await searchCocktails(page, 'gimlet');
		const gimlet = getCard(page, 'Gimlet');
		await expect(gimlet.locator(getGlass('coupe'))).toBeVisible();

		await expect(gimlet.locator('[data-liquid]')).toHaveCount(0);
	});

	test('takes the drink’s colour on its page', async ({ page }) => {
		await page.goto('/cocktail/negroni');

		await expect(page.getByRole('figure').locator(getLiquid('red'))).toBeVisible();
	});

	test('takes the drink’s colour on its party row', async ({ page }) => {
		const negroni = await openPartyPick(page, 'negroni', 'Negroni');

		await expect(negroni.locator(getLiquid('red'))).toBeVisible();
	});
});
