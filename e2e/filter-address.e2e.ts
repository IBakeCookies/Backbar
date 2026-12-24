/* On /cocktails the filters a user sets (With, Without, Strength, Taste) and
   the search they type live in the address. Back from a cocktail, a reload or
   an opened link brings them back. Filtering changes the address in place, so
   it adds no Back step. Back and a reload also find a list opened with Show
   all still open. */

import { expect, test, type Page } from '@playwright/test';
import {
	addFilter,
	getCard,
	getFilters,
	getList,
	getReadyHeading,
	getRemoveFilter,
	getSearchBox,
	getTastes,
	openCocktails,
	PHOTO_HOST,
	pickStrength,
	pressTaste,
	WELL_STOCKED,
} from '#e2e/cocktail-page.ts';
import { stockShelf } from '#e2e/browser-storage.ts';

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

const READY_NOW = /^Ready now\b/;

async function openCard(page: Page, name: string) {
	await getCard(page, name)
		.getByRole('link', {
			name,
			exact: true,
		})
		.click();

	await expect(
		page.getByRole('heading', {
			level: 1,
			name,
			exact: true,
		}),
	).toBeVisible();
}

test.describe('Back from a cocktail', () => {
	test('a list you opened with Show all is open where you left it', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		const list = getList(page, /^1 ingredient away\b/);

		await list
			.getByRole('button', {
				name: 'Show all 82',
			})
			.click();

		await expect(list.getByRole('article')).toHaveCount(82);

		const lastCard = list.getByRole('article').last();

		const name = await lastCard
			.getByRole('heading', {
				level: 3,
			})
			.innerText();

		await openCard(page, name);
		await page.goBack();

		await expect(list.getByRole('article')).toHaveCount(82);
		await expect(lastCard).toBeInViewport();
	});

	test('brings your filters back', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'With', 'camp', 'Campari');
		await openCard(page, 'Negroni');

		await page.goBack();

		await expect(getRemoveFilter(page, 'Campari')).toBeVisible();
	});

	test('brings your search back', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await getSearchBox(page).fill('gimlet');
		await openCard(page, 'Gimlet');

		await page.goBack();

		await expect(getSearchBox(page)).toHaveValue('gimlet');
	});
});

test.describe('a reload keeps', () => {
	test('a list you opened with Show all', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		const list = getList(page, /^1 ingredient away\b/);

		await list
			.getByRole('button', {
				name: 'Show all 82',
			})
			.click();

		await expect(list.getByRole('article')).toHaveCount(82);

		await page.reload();

		await expect(list.getByRole('article')).toHaveCount(82);
	});

	test('the narrowed lists', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'With', 'camp', 'Campari');

		await page.reload();

		await expect(getReadyHeading(page)).toHaveText(/^Ready now\s*4 of 15$/);
	});

	test('the Without filter', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'Without', 'gin', 'Gin');

		await page.reload();

		// Unfiltered, Old Fashioned is eleventh by name, past the six Ready now shows;
		// With gin would drop it.
		await expect(getCard(page, 'Old Fashioned', getList(page, READY_NOW))).toBeVisible();
	});

	test('the strength', async ({ page }) => {
		await page.goto('/cocktails');
		await pickStrength(page, 'Weak');

		await page.reload();

		await expect(
			getFilters(page).getByRole('radio', {
				name: 'Weak',
				exact: true,
			}),
		).toBeChecked();
	});

	test('the tastes', async ({ page }) => {
		await page.goto('/cocktails');
		await pressTaste(page, 'Sour');
		await pressTaste(page, 'Bitter');

		await page.reload();

		await expect(
			getTastes(page).getByRole('button', {
				pressed: true,
			}),
		).toHaveText(['Sour', 'Bitter']);
	});

	test('the search', async ({ page }) => {
		await page.goto('/cocktails');
		await getSearchBox(page).fill('gimlet');

		await page.reload();

		await expect(getSearchBox(page)).toHaveValue('gimlet');
	});
});

test.describe('an address you open', () => {
	test('sets the search it holds', async ({ page }) => {
		await page.goto('/cocktails?q=negroni');

		await expect(getSearchBox(page)).toHaveValue('negroni');
	});

	test('works in German', async ({ page }) => {
		await stockShelf(page, WELL_STOCKED);
		await page.goto('/de/cocktails?with=campari');

		await expect(
			getList(page, /^Jetzt mixbar\b/).getByRole('heading', {
				level: 2,
			}),
		).toHaveText(/^Jetzt mixbar\s*4 von 15$/);
	});

	test('leaves out an ingredient Backbar does not know', async ({ page }) => {
		await stockShelf(page, WELL_STOCKED);
		await page.goto('/cocktails?with=campari&with=no-such-ingredient');

		await expect(getReadyHeading(page)).toHaveText(/^Ready now\s*4 of 15$/);
	});

	test('shows an ingredient it names twice once', async ({ page }) => {
		await page.goto('/cocktails?without=gin&without=gin');

		await expect(getRemoveFilter(page, 'Gin')).toHaveCount(1);
	});

	test('leaves out a taste Backbar does not know', async ({ page }) => {
		await stockShelf(page, WELL_STOCKED);
		await page.goto('/cocktails?taste=sour&taste=salty');

		// Unfiltered, Whiskey Sour is thirteenth by name, past the six Ready now shows.
		await expect(getCard(page, 'Whiskey Sour', getList(page, READY_NOW))).toBeVisible();
	});

	test('leaves out a strength Backbar does not know', async ({ page }) => {
		await stockShelf(page, WELL_STOCKED);
		await page.goto('/cocktails?strength=extreme');

		// The heading renders only after the catalogue loads; a kept "extreme" reads 0 of 15.
		await expect(getReadyHeading(page)).toHaveText(/^Ready now\s*15$/);
	});
});

test('switching language keeps your filters', async ({ page }) => {
	await page.goto('/cocktails');
	await addFilter(page, 'With', 'camp', 'Campari');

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

	// The column is named “Filter” in German, so getFilters cannot reach it.
	await expect(
		page.getByRole('button', {
			name: 'Filter Campari entfernen',
			exact: true,
		}),
	).toBeVisible();
});

test.describe('the address', () => {
	test('filtering adds no Back step', async ({ page }) => {
		await page.goto('/');

		await page
			.getByRole('navigation')
			.getByRole('link', {
				name: /^Cocktails\b/,
			})
			.click();

		await addFilter(page, 'With', 'camp', 'Campari');
		await pickStrength(page, 'Strong');

		await page.goBack();

		await expect(page).toHaveURL(/\/$/);
	});

	test('All cocktails on a cocktail’s page opens the list unfiltered', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'With', 'camp', 'Campari');
		await openCard(page, 'Negroni');

		await page
			.getByRole('link', {
				name: 'All cocktails',
				exact: true,
			})
			.click();

		await expect(getReadyHeading(page)).toHaveText(/^Ready now\s*15$/);
	});

	test('a filter taken off stays off after Back', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'With', 'camp', 'Campari');
		await getRemoveFilter(page, 'Campari').click();
		await openCard(page, 'Gimlet');

		await page.goBack();

		await expect(getReadyHeading(page)).toHaveText(/^Ready now\s*15$/);
	});

	test('typing the search keeps every letter', async ({ page }) => {
		await page.goto('/cocktails');
		const searchBox = getSearchBox(page);
		await expect(searchBox).toBeEnabled();

		await searchBox.pressSequentially('negroni');

		await expect(searchBox).toHaveValue('negroni');
	});
});

test('double-clicking a filter’s X takes off only that filter', async ({ page }) => {
	await page.goto('/cocktails?with=campari&with=cointreau&with=gin');

	const removes = page.getByRole('button', {
		name: /^Remove filter /,
	});

	await expect(removes).toHaveCount(3);

	// The next filter slides into its place, where the second click lands.
	await removes.first().dblclick();

	await expect(page).toHaveURL(/\?with=cointreau&with=gin$/);
	await expect(removes).toHaveCount(2);
});
