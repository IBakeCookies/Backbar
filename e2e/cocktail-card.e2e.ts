/* Every cocktail card, on Home, /cocktails and an ingredient's page, says what
   goes in the drink and how it tastes, and marks one the user likes, so they
   can pick a drink without opening it. In German at /de. */

import { expect, test, type Page } from '@playwright/test';
import { stockRatings, stockShelf } from '#e2e/browser-storage.ts';
import {
	getCard,
	getList,
	getSearchBox,
	openCocktails,
	PHOTO_HOST,
	WELL_STOCKED,
} from '#e2e/cocktail-page.ts';

// With WELL_STOCKED: Daiquiri (Light Rum, Lime juice, Simple Syrup) tastes Sour
// and Fruity; Martini needs Gin and Dry Vermouth, Orange bitters optional;
// Gimlet has no taste. Boulevardier leads Home's Ready now (Bitter, Herbal) and
// Daiquiri leads Light Rum's page.

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

function getTastes(page: Page, cocktail: string, name = 'Taste') {
	return getCard(page, cocktail).getByRole('list', {
		name,
		exact: true,
	});
}

async function openHome(page: Page, ratings: Record<string, 'like' | 'dislike'> = {}) {
	await stockShelf(page, WELL_STOCKED);
	await stockRatings(page, ratings);
	await page.goto('/');
}

async function openLightRum(page: Page, ratings: Record<string, 'like' | 'dislike'> = {}) {
	await stockShelf(page, WELL_STOCKED);
	await stockRatings(page, ratings);
	await page.goto('/ingredient/light-rum');
}

test.describe('a cocktail card', () => {
	test('names the ingredients the cocktail needs', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);

		await expect(
			getCard(page, 'Daiquiri').getByText('Light Rum · Lime juice · Simple Syrup', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('leaves out an ingredient the recipe marks optional', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		// Searched for: Martini sits past the six cards Ready now shows.
		await getSearchBox(page).fill('martini');

		await expect(
			getCard(page, 'Martini').getByText('Gin · Dry Vermouth', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('shows how the cocktail tastes', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);

		await expect(getTastes(page, 'Daiquiri').getByRole('listitem')).toHaveText(['Sour', 'Fruity']);
	});

	test('shows no tastes for a cocktail that has none', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await expect(getCard(page, 'Gimlet')).toBeVisible();

		await expect(getTastes(page, 'Gimlet')).toHaveCount(0);
	});

	test('names the ingredients in German at /de', async ({ page }) => {
		await stockShelf(page, WELL_STOCKED);
		await page.goto('/de/cocktails');

		await expect(
			getCard(page, 'Daiquiri').getByText('Weißer Rum · Limettensaft · Zuckersirup', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('names the tastes in German at /de', async ({ page }) => {
		await stockShelf(page, WELL_STOCKED);
		await page.goto('/de/cocktails');

		await expect(getTastes(page, 'Daiquiri', 'Geschmack').getByRole('listitem')).toHaveText([
			'Sauer',
			'Fruchtig',
		]);
	});
});

test.describe('on Home', () => {
	test('a card names the ingredients the cocktail needs', async ({ page }) => {
		await openHome(page);

		await expect(
			getCard(page, 'Boulevardier').getByText('Bourbon Whiskey · Campari · Sweet Vermouth', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('a card shows how the cocktail tastes', async ({ page }) => {
		await openHome(page);

		await expect(getTastes(page, 'Boulevardier').getByRole('listitem')).toHaveText([
			'Bitter',
			'Herbal',
		]);
	});

	test('a card marks a cocktail you like', async ({ page }) => {
		await openHome(page, {
			boulevardier: 'like',
		});

		await expect(getCard(page, 'Boulevardier', getList(page, /^Ready now\b/))).toContainText(
			'Liked',
		);
	});
});

test.describe("on an ingredient's page", () => {
	test('a card names the ingredients the cocktail needs', async ({ page }) => {
		await openLightRum(page);

		await expect(
			getCard(page, 'Daiquiri').getByText('Light Rum · Lime juice · Simple Syrup', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('a card shows how the cocktail tastes', async ({ page }) => {
		await openLightRum(page);

		await expect(getTastes(page, 'Daiquiri').getByRole('listitem')).toHaveText(['Sour', 'Fruity']);
	});

	test('a card marks a cocktail you like', async ({ page }) => {
		await openLightRum(page, {
			daiquiri: 'like',
		});

		await expect(getCard(page, 'Daiquiri')).toContainText('Liked');
	});
});
