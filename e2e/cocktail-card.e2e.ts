/* Every cocktail card, on Home, /cocktails and an ingredient's page, says what
   goes in the drink and how it tastes, marks one the user likes, and puts it on
   the party list, so they can pick a drink without opening it. In German at
   /de. */

import { expect, test, type Page } from '@playwright/test';
import { readSavedParty, stockRatings, stockShelf } from '#e2e/browser-storage.ts';
import {
	getCard,
	getList,
	getRatingMark,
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

function getPartyToggle(page: Page, cocktail: string, label: 'Add to party' | 'Remove from party') {
	return getCard(page, cocktail).getByRole('button', {
		name: `${label}: ${cocktail}`,
		exact: true,
	});
}

async function pressPartyToggle(
	page: Page,
	cocktail: string,
	label: 'Add to party' | 'Remove from party',
) {
	// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
	await expect(getPartyToggle(page, cocktail, label)).toBeVisible();
	await getPartyToggle(page, cocktail, label).click();
}

async function readSavedPartyIds(page: Page) {
	return (await readSavedParty(page)).map((pick) => pick.cocktailId);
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

	test('Add to party puts the cocktail on your party list', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);

		await pressPartyToggle(page, 'Daiquiri', 'Add to party');

		await expect(getPartyToggle(page, 'Daiquiri', 'Remove from party')).toBeVisible();
		await expect.poll(() => readSavedPartyIds(page)).toEqual(['daiquiri']);
	});

	test('a double-click on Add to party still leaves it on your party list', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await expect(getPartyToggle(page, 'Daiquiri', 'Add to party')).toBeVisible();

		await getPartyToggle(page, 'Daiquiri', 'Add to party').dblclick();

		await expect(getPartyToggle(page, 'Daiquiri', 'Remove from party')).toBeVisible();
		await expect.poll(() => readSavedPartyIds(page)).toEqual(['daiquiri']);
	});

	test('Remove from party takes it off your party list', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await pressPartyToggle(page, 'Daiquiri', 'Add to party');
		await expect.poll(() => readSavedPartyIds(page)).toEqual(['daiquiri']);

		await pressPartyToggle(page, 'Daiquiri', 'Remove from party');

		await expect(getPartyToggle(page, 'Daiquiri', 'Add to party')).toBeVisible();
		await expect.poll(() => readSavedPartyIds(page)).toEqual([]);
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

		await expect(
			getRatingMark(getCard(page, 'Boulevardier', getList(page, /^Ready now\b/)), 'Liked'),
		).toBeVisible();
	});

	test('a card has Add to party', async ({ page }) => {
		await openHome(page);

		await expect(getPartyToggle(page, 'Boulevardier', 'Add to party')).toBeVisible();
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

		await expect(getRatingMark(getCard(page, 'Daiquiri'), 'Liked')).toBeVisible();
	});

	test('a card has Add to party', async ({ page }) => {
		await openLightRum(page);

		await expect(getPartyToggle(page, 'Daiquiri', 'Add to party')).toBeVisible();
	});
});
