import { expect, type Locator, type Page } from '@playwright/test';
import { stockShelf } from '#e2e/browser-storage.ts';

export const PHOTO_HOST = 'https://raw.githubusercontent.com/**';

// The card grid holds four columns at the widest, one on a phone.
export const WIDE = {
	width: 1600,
	height: 900,
};

export const PHONE = {
	width: 390,
	height: 844,
};

// A 1×1 transparent PNG.
export const PIXEL = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
	'base64',
);

// Makes 14 cocktails.
export const WELL_STOCKED = [
	'gin',
	'lime-juice',
	'simple-syrup',
	'light-rum',
	'dry-vermouth',
	'tonic',
	'sweet-vermouth',
	'campari',
	'angostura-aromatic-bitters',
	'bourbon-whiskey',
	'lemon-juice',
];

export function getList(page: Page, title: RegExp) {
	return page.getByRole('region', {
		name: title,
	});
}

export function getCard(page: Page, name: string, scope: Locator | Page = page) {
	return scope.getByRole('article').filter({
		has: page.getByRole('heading', {
			name,
			exact: true,
		}),
	});
}

export function getSearchBox(page: Page) {
	return page.getByRole('searchbox', {
		name: 'Search all cocktails',
	});
}

export async function openCocktails(page: Page, shelf: string[]) {
	await stockShelf(page, shelf);
	await page.goto('/cocktails');
}

export async function openCocktail(page: Page, cocktailId: string, shelf: string[]) {
	await stockShelf(page, shelf);
	await page.goto(`/cocktail/${cocktailId}`);
}

/** Like or Dislike on a cocktail's page. */
export function getRatingButton(page: Page, name: 'Like' | 'Dislike') {
	return page
		.getByRole('group', {
			name: 'Rate this cocktail',
		})
		.getByRole('button', {
			name,
			exact: true,
		});
}

export async function rate(page: Page, name: 'Like' | 'Dislike') {
	// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
	await expect(getRatingButton(page, name)).toBeVisible();
	await getRatingButton(page, name).click();
}

/** The /cocktails filter column. */
export function getFilters(page: Page) {
	return page.getByRole('complementary', {
		name: 'Filters',
	});
}

/** On a phone, the button the filters fold behind. */
export function getFilterToggle(page: Page) {
	return getFilters(page).getByRole('button', {
		name: /^Filters\b/,
	});
}

export async function unfoldFilters(page: Page) {
	await expect(getFilterToggle(page)).toBeVisible();
	await getFilterToggle(page).click();
}
