/* On /cocktails a user presses one or more tastes (Sour, Sweet, Bitter, Dry,
   Fruity, Herbal, Spicy) and sees only the cocktails that taste of all of
   them, in every list and in search, without touching their shelf. */

import { expect, test, type Page } from '@playwright/test';
import {
	getCard,
	getFilters,
	getFilterToggle,
	getList,
	getSearchBox,
	openCocktails,
	PHOTO_HOST,
	unfoldFilters,
	WELL_STOCKED,
} from '#e2e/cocktail-page.ts';

function getTastes(page: Page) {
	return getFilters(page).getByRole('group', {
		name: 'Taste',
		exact: true,
	});
}

function getTaste(page: Page, name: string) {
	return getTastes(page).getByRole('button', {
		name,
		exact: true,
	});
}

async function pressTaste(page: Page, name: string) {
	// Fails in seconds, not on the click's 60 s timeout, while the chips are absent.
	await expect(getTaste(page, name)).toBeVisible();
	await getTaste(page, name).click();
}

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

test('offers seven tastes', async ({ page }) => {
	await page.goto('/cocktails');

	await expect(getTastes(page).getByRole('button')).toHaveText([
		'Sour',
		'Sweet',
		'Bitter',
		'Dry',
		'Fruity',
		'Herbal',
		'Spicy',
	]);
});

test.describe('a taste', () => {
	test('keeps the cocktails that taste of it', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await pressTaste(page, 'Sour');

		// 28 % lemon juice. Unfiltered, it is thirteenth by name, past the six Ready now shows.
		await expect(getCard(page, 'Whiskey Sour', getList(page, /^Ready now\b/))).toBeVisible();
	});

	test('drops the cocktails that do not', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await pressTaste(page, 'Sour');

		// Unfiltered, Boulevardier is first in Ready now.
		await expect(getCard(page, 'Boulevardier')).toHaveCount(0);
	});

	test('shows it is pressed', async ({ page }) => {
		await page.goto('/cocktails');
		await pressTaste(page, 'Sour');

		await expect(getTaste(page, 'Sour')).toHaveAttribute('aria-pressed', 'true');
	});

	test('pressed again, shows every cocktail again', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await pressTaste(page, 'Bitter');
		await expect(getCard(page, 'Gimlet')).toHaveCount(0);

		await pressTaste(page, 'Bitter');

		await expect(getCard(page, 'Gimlet', getList(page, /^Ready now\b/))).toBeVisible();
	});

	test('Dry keeps a cocktail with little sugar', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await pressTaste(page, 'Dry');

		// 10 g/L. Unfiltered, Martini is ninth by name, past the six Ready now shows.
		await expect(getCard(page, 'Martini', getList(page, /^Ready now\b/))).toBeVisible();
	});

	test('keeps only the cocktails that taste of every one you press', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await pressTaste(page, 'Bitter');
		await pressTaste(page, 'Dry');

		// Boulevardier is Bitter, first of them by name, at 114 g/L of sugar.
		await expect(getCard(page, 'Boulevardier')).toHaveCount(0);
	});

	test('Clear filters takes it off', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await pressTaste(page, 'Bitter');

		await getFilters(page)
			.getByRole('button', {
				name: 'Clear filters',
			})
			.click();

		await expect(
			getList(page, /^Ready now\b/).getByRole('heading', {
				level: 2,
			}),
		).toHaveText(/^Ready now\s*14$/);
	});
});

test('a taste narrows the search results, even with an empty shelf', async ({ page }) => {
	await page.goto('/cocktails');
	await getSearchBox(page).fill('martini');
	await expect(getCard(page, 'Martini')).toBeVisible();

	// Martini has 10 g/L of sugar; Espresso Martini, 167.
	await pressTaste(page, 'Sweet');

	await expect(getCard(page, 'Martini')).toHaveCount(0);
});

test.describe('on a phone', () => {
	test.use({
		viewport: {
			width: 390,
			height: 844,
		},
	});

	test('the Filters button counts each taste you press', async ({ page }) => {
		await page.goto('/cocktails');
		await unfoldFilters(page);
		await pressTaste(page, 'Sour');
		await pressTaste(page, 'Bitter');

		await expect(getFilterToggle(page)).toHaveText(/^Filters\s*2$/);
	});

	test('folded, a taste’s × takes it off', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await unfoldFilters(page);
		await pressTaste(page, 'Bitter');
		await getFilterToggle(page).click();
		await expect(getCard(page, 'Gimlet')).toHaveCount(0);

		await getFilters(page)
			.getByRole('button', {
				name: 'Remove filter Bitter',
				exact: true,
			})
			.click();

		await expect(getCard(page, 'Gimlet', getList(page, /^Ready now\b/))).toBeVisible();
	});
});

test('speaks German at /de/cocktails', async ({ page }) => {
	await page.goto('/de/cocktails');

	await expect(
		page
			.getByRole('group', {
				name: 'Geschmack',
				exact: true,
			})
			.getByRole('button', {
				name: 'Sauer',
				exact: true,
			}),
	).toBeVisible();
});
