/* On /cocktails a user mixing for a friend ticks Show disliked in the filters,
   and the cocktails they disliked come back to Ready now and the lists further
   away, until they untick it or open /cocktails afresh. A card there says
   whether the user liked or disliked its cocktail. In German at /de/cocktails. */

import { expect, test, type Page } from '@playwright/test';
import { addFilter, getCard, getList, getSearchBox, PHOTO_HOST } from '#e2e/cocktail-page.ts';
import { stockRatings, stockShelf } from '#e2e/browser-storage.ts';

// Makes Gimlet and Tom Macy's Gimlet, nothing else.
const READY_GIMLET = ['gin', 'lime-juice', 'simple-syrup'];
// Six cocktails are 1 away, Gimlet among them.
const GIN_AND_LIME = ['gin', 'lime-juice'];
const READY_NOW = /^Ready now\b/;

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

async function openCocktails(
	page: Page,
	shelf: string[],
	ratings: Record<string, 'like' | 'dislike'>,
	path = '/cocktails',
) {
	await stockShelf(page, shelf);
	await stockRatings(page, ratings);
	await page.goto(path);
}

// The filter column; its name is "Filters" only in English.
function getShowDisliked(page: Page, name = 'Show disliked') {
	return page.getByRole('complementary').getByRole('checkbox', {
		name,
		exact: true,
	});
}

async function showDisliked(page: Page, name?: string) {
	// Fails in seconds, not on the check's 60 s timeout, while the checkbox is absent.
	await expect(getShowDisliked(page, name)).toBeVisible();
	await getShowDisliked(page, name).check();
}

function getHeading(page: Page, title: RegExp) {
	return getList(page, title).getByRole('heading', {
		level: 2,
	});
}

function getLabel(page: Page, cocktailName: string, label: string) {
	return getCard(page, cocktailName).getByText(label, {
		exact: true,
	});
}

test.describe('Show disliked', () => {
	test('brings a disliked cocktail back to Ready now', async ({ page }) => {
		await openCocktails(page, READY_GIMLET, {
			gimlet: 'dislike',
		});

		await showDisliked(page);

		await expect(getCard(page, 'Gimlet', getList(page, READY_NOW))).toBeVisible();
	});

	test('counts it in Ready now', async ({ page }) => {
		await openCocktails(page, READY_GIMLET, {
			gimlet: 'dislike',
		});

		await showDisliked(page);

		await expect(getHeading(page, READY_NOW)).toHaveText(/^Ready now\s*2$/);
	});

	test('brings disliked cocktails back to the lists further away', async ({ page }) => {
		await openCocktails(page, GIN_AND_LIME, {
			gimlet: 'dislike',
		});

		await showDisliked(page);

		await expect(getHeading(page, /^1 ingredient away\b/)).toHaveText(/^1 ingredient away\s*6$/);
	});

	test('counts them in the total under a filter', async ({ page }) => {
		await openCocktails(page, READY_GIMLET, {
			gimlet: 'dislike',
		});

		await showDisliked(page);

		await addFilter(page, 'With', 'gin', 'Gin');

		await expect(getHeading(page, READY_NOW)).toHaveText(/^Ready now\s*2 of 2$/);
	});

	test('unticked, hides them again', async ({ page }) => {
		await openCocktails(page, READY_GIMLET, {
			gimlet: 'dislike',
		});

		await showDisliked(page);

		await getShowDisliked(page).uncheck();

		await expect(getHeading(page, READY_NOW)).toHaveText(/^Ready now\s*1$/);
	});

	test('stays ticked after a reload', async ({ page }) => {
		await openCocktails(page, READY_GIMLET, {
			gimlet: 'dislike',
		});

		await showDisliked(page);

		await page.reload();

		await expect(getShowDisliked(page)).toBeChecked();
	});

	test('stays ticked Back from a cocktail', async ({ page }) => {
		await openCocktails(page, READY_GIMLET, {
			gimlet: 'dislike',
		});

		await showDisliked(page);

		await getCard(page, 'Gimlet')
			.getByRole('link', {
				name: 'Gimlet',
				exact: true,
			})
			.click();

		await expect(
			page.getByRole('heading', {
				level: 1,
				name: 'Gimlet',
				exact: true,
			}),
		).toBeVisible();

		await page.goBack();

		await expect(getShowDisliked(page)).toBeChecked();
	});

	test('is unticked when you open /cocktails afresh', async ({ page }) => {
		await openCocktails(page, READY_GIMLET, {
			gimlet: 'dislike',
		});

		await showDisliked(page);

		await page.goto('/cocktails');

		await expect(getShowDisliked(page)).not.toBeChecked();
	});
});

test.describe('a card on /cocktails', () => {
	test('of a liked cocktail says Liked', async ({ page }) => {
		await openCocktails(page, READY_GIMLET, {
			gimlet: 'like',
		});

		await expect(getLabel(page, 'Gimlet', 'Liked')).toBeVisible();
	});

	test('of a disliked cocktail says Disliked', async ({ page }) => {
		await openCocktails(page, READY_GIMLET, {
			gimlet: 'dislike',
		});

		await showDisliked(page);

		await expect(getLabel(page, 'Gimlet', 'Disliked')).toBeVisible();
	});

	test('of a disliked cocktail found by name says Disliked', async ({ page }) => {
		await openCocktails(page, READY_GIMLET, {
			gimlet: 'dislike',
		});

		await getSearchBox(page).fill('Gimlet');

		await expect(getLabel(page, 'Gimlet', 'Disliked')).toBeVisible();
	});

	test('of an unrated cocktail says neither', async ({ page }) => {
		await openCocktails(page, READY_GIMLET, {
			gimlet: 'like',
		});

		await expect(getCard(page, 'Tom Macy’s Gimlet')).toBeVisible();

		await expect(getCard(page, 'Tom Macy’s Gimlet').getByText(/^(Liked|Disliked)$/)).toHaveCount(0);
	});
});

test('speaks German at /de/cocktails', async ({ page }) => {
	await openCocktails(
		page,
		READY_GIMLET,
		{
			gimlet: 'dislike',
		},
		'/de/cocktails',
	);

	await showDisliked(page, 'Nicht gemochte zeigen');

	await expect(getLabel(page, 'Gimlet', 'Nicht gemocht')).toBeVisible();
});
