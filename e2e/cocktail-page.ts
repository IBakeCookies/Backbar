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

// Makes 15 cocktails.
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

// Makes Gimlet and Tom Macy's Gimlet, nothing else: one bottle each in
// Spirits (Gin), Juices (Lime juice) and Sweeteners (Simple Syrup).
export const READY_GIMLET = ['gin', 'lime-juice', 'simple-syrup'];

/** Whether the page fits its window, with nothing to scroll sideways to. */
export function isPageFitting(page: Page) {
	return page.evaluate(
		() => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
	);
}

export function getList(page: Page, title: RegExp) {
	return page.getByRole('region', {
		name: title,
	});
}

/** Ready now and its count. */
export function getReadyHeading(page: Page) {
	return getList(page, /^Ready now\b/).getByRole('heading', {
		level: 2,
	});
}

/** The cocktails under Ready now, six at most. */
export function getReadyNames(page: Page) {
	return getList(page, /^Ready now\b/).getByRole('heading', {
		level: 3,
	});
}

/** The Similar cocktails list on a cocktail's page; German pages pass their own title. */
export function getSimilar(page: Page, title = /^Similar cocktails$/) {
	return getList(page, title);
}

/** Opens a cocktail from the Similar list, in-app, so the page component is reused. */
export async function openSimilar(page: Page, name: string, title?: RegExp) {
	await getSimilar(page, title)
		.getByRole('link', {
			name,
			exact: true,
		})
		.click();
}

/** A rating's thumbs-up or thumbs-down icon, named Liked or Disliked (Gemocht, Nicht gemocht). */
export function getRatingMark(scope: Locator, name: string | RegExp) {
	return scope.getByRole('img', {
		name,
		exact: true,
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

/** An ingredient's row in a recipe. */
export function getRow(page: Page, ingredient: string, scope: Locator | Page = page) {
	return scope.getByRole('listitem').filter({
		has: page.getByText(ingredient, {
			exact: true,
		}),
	});
}

/** The nav's link to /shelf; its name carries the bottle count. */
export function getShelfLink(page: Page) {
	return page
		.getByRole('navigation', {
			name: 'Main',
		})
		.getByRole('link', {
			name: /^Shelf\b/,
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

/** The block a cocktail's page opens with: its name and the pills under it. */
export function getCocktailHeader(page: Page, name: string) {
	return page
		.getByRole('heading', {
			level: 1,
			name,
			exact: true,
		})
		.locator('xpath=..');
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

/** The × on a filter that is set. */
export function getRemoveFilter(page: Page, name: string) {
	return getFilters(page).getByRole('button', {
		name: `Remove filter ${name}`,
		exact: true,
	});
}

/** Types into With or Without and picks the suggestion whose name starts with `name`. */
export async function addFilter(
	page: Page,
	section: 'With' | 'Without',
	typed: string,
	name: string,
) {
	const filters = getFilters(page);
	const input = filters.getByLabel(`Add an ingredient to “${section}”`);

	// Fails in seconds, not on the fill's 60 s timeout, while the picker is absent.
	await expect(input).toBeVisible();
	await input.fill(typed);

	await filters
		.getByRole('button', {
			name: new RegExp(`^${name}\\b`),
		})
		.click();

	await expect(getRemoveFilter(page, name)).toBeVisible();
}

export async function pickStrength(page: Page, strength: string) {
	const radio = getFilters(page).getByRole('radio', {
		name: strength,
		exact: true,
	});

	await expect(radio).toBeVisible();
	await radio.check();
}

export function getTastes(page: Page) {
	return getFilters(page).getByRole('group', {
		name: 'Taste',
		exact: true,
	});
}

export function getTaste(page: Page, name: string) {
	return getTastes(page).getByRole('button', {
		name,
		exact: true,
	});
}

export async function pressTaste(page: Page, name: string) {
	// Fails in seconds, not on the click's 60 s timeout, while the chips are absent.
	await expect(getTaste(page, name)).toBeVisible();
	await getTaste(page, name).click();
}
