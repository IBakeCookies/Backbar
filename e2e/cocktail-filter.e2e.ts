/* On /cocktails a user narrows what they see without touching their shelf:
   With these ingredients (a kind also catches its variants), Without those,
   and one strength. Every list and the search results narrow, and a filtered
   list counts what passes out of all it holds. On a phone the filters fold
   behind a Filters button, and the ones set stay in view. In German at
   /de/cocktails. */

import { expect, test } from '@playwright/test';
import {
	addFilter,
	getCard,
	getFilters,
	getFilterToggle,
	getList,
	getReadyHeading,
	getReadyNames,
	getRemoveFilter,
	getSearchBox,
	getTaste,
	openCocktails,
	PHONE,
	PHOTO_HOST,
	pickStrength,
	unfoldFilters,
	WELL_STOCKED,
} from '#e2e/cocktail-page.ts';

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

test('With a kind keeps the cocktails that use a variant of it, until its × takes it off', async ({
	page,
}) => {
	await openCocktails(page, WELL_STOCKED);
	await addFilter(page, 'With', 'whiskey', 'Whiskey');

	// All three ask for Bourbon Whiskey.
	await expect
		.soft(getReadyNames(page))
		.toHaveText(['Boulevardier', 'Old Fashioned', 'Whiskey Sour']);

	await getRemoveFilter(page, 'Whiskey').click();

	await expect(getReadyHeading(page)).toHaveText(/^Ready now\s*15$/);
});

test('With keeps the cocktails that use every ingredient you add, until Clear filters', async ({
	page,
}) => {
	await openCocktails(page, WELL_STOCKED);
	await addFilter(page, 'With', 'camp', 'Campari');

	await expect
		.soft(getReadyNames(page))
		.toHaveText(['Boulevardier', 'Cardinale', 'Negroni', 'Whitechapel G&T']);

	await expect
		.soft(
			page.getByRole('region').getByRole('heading', {
				level: 2,
			}),
		)
		.toHaveText([
			/^Ready now\s*4 of 15$/,
			/^1 ingredient away\s*22 of 82$/,
			/^2 ingredients away\s*28 of 218$/,
			/^3 ingredients away\s*14 of 231$/,
			/^4\+ ingredients away\s*11 of 254$/,
		]);

	// The header counts what the shelf mixes, filtered or not.
	await expect
		.soft(
			page.getByRole('heading', {
				level: 1,
			}),
		)
		.toHaveText('You can mix 15 cocktails');

	await addFilter(page, 'With', 'gin', 'Gin');

	await expect.soft(getReadyNames(page)).toHaveText(['Cardinale', 'Negroni', 'Whitechapel G&T']);

	await pickStrength(page, 'Weak');

	await getFilters(page)
		.getByRole('button', {
			name: 'Clear filters',
		})
		.click();

	await expect(getReadyHeading(page)).toHaveText(/^Ready now\s*15$/);
});

test('Without drops the cocktails that use the ingredient, and leaves it on the shelf', async ({
	page,
}) => {
	await openCocktails(page, WELL_STOCKED);
	await addFilter(page, 'Without', 'gin', 'Gin');

	await expect
		.soft(getReadyNames(page))
		.toHaveText(['Boulevardier', 'Daiquiri', 'Old Fashioned', 'Whiskey Sour']);

	await page
		.getByRole('navigation')
		.getByRole('link', {
			name: /^Shelf\b/,
		})
		.click();

	await expect(
		page.getByRole('checkbox', {
			name: /^Gin\b/,
		}),
	).toBeChecked();
});

test('a strength keeps its cocktails, says when there are none, and Any shows all', async ({
	page,
}) => {
	await openCocktails(page, WELL_STOCKED);
	await pickStrength(page, 'Weak');

	await expect.soft(getReadyNames(page)).toHaveText(['Gin & Tonic']);

	await pickStrength(page, 'Non-alcoholic');

	await expect
		.soft(getList(page, /^Ready now\b/))
		.toContainText(/0 of 15.*None with these filters\./);

	await pickStrength(page, 'Any');

	await expect(getReadyHeading(page)).toHaveText(/^Ready now\s*15$/);
});

test('the filters narrow the search results, even with an empty shelf', async ({ page }) => {
	await page.goto('/cocktails');
	await getSearchBox(page).fill('gimlet');
	await pickStrength(page, 'Medium');

	await expect
		.soft(
			page.getByRole('heading', {
				name: /for “gimlet”$/,
			}),
		)
		.toHaveText('1 result for “gimlet”');

	await pickStrength(page, 'Weak');

	await expect.soft(page.getByText('None with these filters.')).toBeVisible();

	await getSearchBox(page).fill('zombie');
	await pickStrength(page, 'Strong');

	// Zombie is 9 missing.
	await expect(getCard(page, 'Zombie')).toBeVisible();
});

test('the picker suggests six ingredients at most, and Enter adds the first', async ({ page }) => {
	await page.goto('/cocktails');
	const input = getFilters(page).getByLabel('Add an ingredient to “With”');

	await expect(input).toBeVisible();
	await input.fill('spirit');

	// A whole kind.
	await expect
		.soft(
			getFilters(page).getByRole('button', {
				name: /^Spirits\b/,
			}),
		)
		.toBeVisible();

	await input.fill('rum');

	// 10 names hold "rum". By recipe count alone, Rum comes last of them.
	await expect
		.soft(
			getFilters(page).getByRole('button', {
				name: /rum/i,
			}),
		)
		.toHaveText([
			'Rum incl. variants',
			'Light Rum',
			'Dark Rum incl. variants',
			'Jamaican Rum',
			'Brown Rum',
			'Overproof Rum',
		]);

	await input.press('Enter');

	await expect(getRemoveFilter(page, 'Rum')).toBeVisible();
});

test('the picker speaks German at /de/cocktails', async ({ page }) => {
	await page.goto('/de/cocktails');

	const input = page.getByLabel('Zutat zu „Mit“ hinzufügen');

	await expect(input).toBeVisible();
	await input.fill('zitron');

	await expect(
		page.getByRole('button', {
			name: /^Zitronensaft\b/,
		}),
	).toBeVisible();
});

test('on desktop the filters stay in view while the lists scroll', async ({ page }) => {
	// A small laptop's window, shorter than the filters.
	await page.setViewportSize({
		width: 1366,
		height: 650,
	});

	await openCocktails(page, WELL_STOCKED);

	await getList(page, /^1 ingredient away\b/)
		.getByRole('button', {
			name: 'Show all 82',
		})
		.click();

	// Not the last list: at the page's end the column scrolls up with it.
	await getList(page, /^2 ingredients away\b/).scrollIntoViewIfNeeded();

	await expect(getFilters(page)).toBeInViewport({
		ratio: 1,
	});

	await getFilters(page).hover();
	await page.mouse.wheel(0, 600);

	await expect(getTaste(page, 'Spicy')).toBeInViewport({
		ratio: 1,
	});
});

test('on a phone the filters fold behind a button that counts them, the ones set in view', async ({
	page,
}) => {
	await page.setViewportSize(PHONE);
	await openCocktails(page, WELL_STOCKED);
	const input = getFilters(page).getByLabel('Add an ingredient to “With”');

	await expect(getFilterToggle(page)).toBeVisible();
	await expect.soft(input).toBeHidden();

	await unfoldFilters(page);

	await expect.soft(input).toBeVisible();

	await pickStrength(page, 'Strong');
	await addFilter(page, 'With', 'camp', 'Campari');

	await expect.soft(getFilterToggle(page)).toHaveText(/^Filters\s*2$/);

	await getFilterToggle(page).click();

	await expect
		.soft(
			getFilters(page).getByText('With Campari', {
				exact: true,
			}),
		)
		.toBeVisible();

	await expect.soft(getReadyHeading(page)).toHaveText(/^Ready now\s*3 of 15$/);

	await getRemoveFilter(page, 'Campari').click();

	await expect(getReadyHeading(page)).toHaveText(/^Ready now\s*9 of 15$/);
});
