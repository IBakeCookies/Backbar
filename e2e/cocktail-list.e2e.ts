/* On /cocktails a user sees what their shelf mixes: the cocktails ready now
   and those 1 to 4 ingredients away, each card with its photo, what is missing
   and what stands in. One click puts a missing ingredient on the shelf, and
   Undo takes it back. Search finds any cocktail by name, however far away it
   is. In German at /de/cocktails. */

import { expect, test, type Page } from '@playwright/test';
import {
	getCard,
	getList,
	getSearchBox,
	openCocktails,
	PHOTO_HOST,
	WELL_STOCKED,
} from '#e2e/cocktail-page.ts';
import { readSavedShelf, stockShelf } from '#e2e/shelf-storage.ts';

// A 1×1 transparent PNG.
const PIXEL = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
	'base64',
);

// Makes Gimlet and Tom Macy's Gimlet, nothing else.
const READY_GIMLET = ['gin', 'lime-juice', 'simple-syrup'];
// Gimlet is 1 away, missing Simple Syrup, third by name in a list of 6.
const GIN_AND_LIME = ['gin', 'lime-juice'];

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

test('the nav leads to the cocktails', async ({ page }) => {
	await page.goto('/');

	await page
		.getByRole('navigation')
		.getByRole('link', {
			name: /^Cocktails\b/,
		})
		.click();

	await expect(page).toHaveURL(/\/cocktails$/);
});

test.describe('a first visit', () => {
	test('says your shelf is empty', async ({ page }) => {
		await page.goto('/cocktails');

		await expect(
			page.getByRole('heading', {
				name: 'Your shelf is empty',
			}),
		).toBeVisible();
	});

	test('leads to the shelf', async ({ page }) => {
		await page.goto('/cocktails');

		await page
			.getByRole('link', {
				name: 'Stock your shelf',
			})
			.click();

		await expect(page).toHaveURL(/\/shelf$/);
	});

	test('shows no lists', async ({ page }) => {
		await page.goto('/cocktails');

		await expect(
			page.getByRole('heading', {
				name: 'Your shelf is empty',
			}),
		).toBeVisible();

		await expect(getList(page, /^Ready now\b/)).toHaveCount(0);
	});
});

test('a shelf that is still loading is not called empty', async ({ page }) => {
	await page.addInitScript(() => {
		// A request that never fires: the shelf read never settles.
		IDBFactory.prototype.open = () => ({}) as IDBOpenDBRequest;
	});

	await page.goto('/cocktails');
	await expect(page.getByText('Loading your shelf…')).toBeAttached();

	await expect(
		page.getByRole('heading', {
			name: 'Your shelf is empty',
		}),
	).toHaveCount(0);
});

test('the header says how many cocktails the shelf mixes', async ({ page }) => {
	await openCocktails(page, READY_GIMLET);

	await expect(
		page.getByRole('heading', {
			level: 1,
		}),
	).toHaveText('You can mix 2 cocktails');
});

test.describe('the lists', () => {
	test('a cocktail you have everything for is under Ready now', async ({ page }) => {
		await openCocktails(page, READY_GIMLET);

		await expect(getCard(page, 'Gimlet', getList(page, /^Ready now\b/))).toBeVisible();
	});

	for (const [missing, title, name] of [
		[1, '1 ingredient away', 'Gimlet'],
		[2, '2 ingredients away', '1934 Cosmo'],
		[3, '3 ingredients away', '20th Century'],
		[4, '4 ingredients away', 'Absinthe Old Fashioned'],
	] as const) {
		test(`a cocktail ${missing} short is under “${title}”`, async ({ page }) => {
			await openCocktails(page, GIN_AND_LIME);

			await expect(getCard(page, name, getList(page, new RegExp(`^${title}\\b`)))).toBeVisible();
		});
	}

	test('Ready now counts the cocktails you can mix', async ({ page }) => {
		await openCocktails(page, READY_GIMLET);

		await expect(
			getList(page, /^Ready now\b/).getByRole('heading', {
				level: 2,
			}),
		).toHaveText(/^Ready now\s*2$/);
	});

	test('a list shows its first three cocktails', async ({ page }) => {
		await openCocktails(page, GIN_AND_LIME);

		await expect(getList(page, /^1 ingredient away\b/).getByRole('article')).toHaveCount(3);
	});

	test('Ready now shows its first six cocktails', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);

		await expect(getList(page, /^Ready now\b/).getByRole('article')).toHaveCount(6);
	});

	test('Show all lists every cocktail in the list', async ({ page }) => {
		await openCocktails(page, GIN_AND_LIME);

		const oneAway = getList(page, /^1 ingredient away\b/);

		await oneAway
			.getByRole('button', {
				name: 'Show all 6',
			})
			.click();

		await expect(oneAway.getByRole('article')).toHaveCount(6);
	});

	test('Show fewer folds the list back to three', async ({ page }) => {
		await openCocktails(page, GIN_AND_LIME);

		const oneAway = getList(page, /^1 ingredient away\b/);

		await oneAway
			.getByRole('button', {
				name: 'Show all 6',
			})
			.click();

		await oneAway
			.getByRole('button', {
				name: 'Show fewer',
			})
			.click();

		await expect(oneAway.getByRole('article')).toHaveCount(3);
	});

	test('a list with no cocktail in it says so', async ({ page }) => {
		// Campari alone makes nothing.
		await openCocktails(page, ['campari']);

		await expect(getList(page, /^Ready now\b/)).toContainText('Nothing here yet.');
	});

	test('the lists speak German at /de/cocktails', async ({ page }) => {
		await stockShelf(page, READY_GIMLET);
		await page.goto('/de/cocktails');

		await expect(getList(page, /^Jetzt mixbar\b/)).toBeVisible();
	});
});

test.describe('a card', () => {
	test('lists the ingredients the shelf is missing', async ({ page }) => {
		await openCocktails(page, GIN_AND_LIME);

		await expect(
			getCard(page, 'Gimlet').getByRole('button', {
				name: 'Add Simple Syrup to your shelf',
			}),
		).toBeVisible();
	});

	test('says what is made from a bottle on the shelf', async ({ page }) => {
		await openCocktails(page, ['gin', 'lime', 'sugar']);

		await expect(getCard(page, 'Gimlet')).toContainText('Lime juice from Lime');
	});

	test('says which bottle stands in for another', async ({ page }) => {
		await openCocktails(page, ['old-tom-gin', 'lime-juice', 'simple-syrup']);

		await expect(getCard(page, 'Gimlet')).toContainText('Old Tom Gin instead of Gin');
	});

	test('shows the glass and the strength', async ({ page }) => {
		await openCocktails(page, READY_GIMLET);

		await expect(
			getCard(page, 'Gimlet').getByText('Coupe · 21%', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('without a known glass shows just the strength', async ({ page }) => {
		await page.goto('/cocktails');
		await getSearchBox(page).fill('blue hawaii');

		await expect(
			getCard(page, 'Blue Hawaii').getByText('9%', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('shows the cocktail’s photo', async ({ page }) => {
		await page.route(PHOTO_HOST, (route) =>
			route.fulfill({
				contentType: 'image/png',
				body: PIXEL,
			}),
		);

		await openCocktails(page, READY_GIMLET);

		await expect(
			getCard(page, 'Gimlet').locator('img[src$="/cocktails/gimlet/gimlet.webp"]'),
		).toBeVisible();
	});

	test('whose photo cannot load shows no broken image', async ({ page }) => {
		await openCocktails(page, READY_GIMLET);
		await expect(getCard(page, 'Gimlet')).toBeVisible();

		await expect(getCard(page, 'Gimlet').locator('img')).toHaveCount(0);
	});
});

test.describe('search', () => {
	test('finds a cocktail by name', async ({ page }) => {
		await page.goto('/cocktails');
		await getSearchBox(page).fill('gimlet');

		await expect(getCard(page, 'Gimlet')).toBeVisible();
	});

	test('says how many cocktails it found', async ({ page }) => {
		await page.goto('/cocktails');
		await getSearchBox(page).fill('gimlet');

		await expect(
			page.getByRole('heading', {
				name: /for “gimlet”$/,
			}),
		).toHaveText('5 results for “gimlet”');
	});

	test('finds a cocktail far from your shelf', async ({ page }) => {
		await page.goto('/cocktails');
		await getSearchBox(page).fill('zombie');

		await expect(getCard(page, 'Zombie')).toBeVisible();
	});

	test('says how many ingredients a result is missing', async ({ page }) => {
		await page.goto('/cocktails');
		await getSearchBox(page).fill('zombie');

		await expect(getCard(page, 'Zombie')).toContainText('9 missing');
	});

	test('lists what you can mix first', async ({ page }) => {
		await openCocktails(page, READY_GIMLET);
		await getSearchBox(page).fill('gimlet');

		// By name alone, Creole Gimlet would come first.
		await expect(
			page.getByRole('article').first().getByRole('heading', {
				level: 3,
			}),
		).toHaveText('Gimlet');
	});

	test('says so when no cocktail matches', async ({ page }) => {
		await page.goto('/cocktails');
		await getSearchBox(page).fill('zzzz');

		await expect(page.getByText('No cocktail is called “zzzz”.')).toBeVisible();
	});

	test('puts the lists aside while it runs', async ({ page }) => {
		await openCocktails(page, READY_GIMLET);
		await getSearchBox(page).fill('gimlet');
		await expect(getCard(page, 'Gimlet')).toBeVisible();

		await expect(getList(page, /^Ready now\b/)).toHaveCount(0);
	});

	test('cleared, brings the lists back', async ({ page }) => {
		await openCocktails(page, READY_GIMLET);
		await getSearchBox(page).fill('gimlet');

		await page
			.getByRole('button', {
				name: 'Clear search',
			})
			.click();

		await expect(getList(page, /^Ready now\b/)).toBeVisible();
	});
});

test.describe('adding a missing ingredient', () => {
	async function addSimpleSyrup(page: Page) {
		await openCocktails(page, GIN_AND_LIME);

		const add = getCard(page, 'Gimlet').getByRole('button', {
			name: 'Add Simple Syrup to your shelf',
		});

		// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
		await expect(add).toBeVisible();
		await add.click();
	}

	test('makes the cocktail ready', async ({ page }) => {
		await addSimpleSyrup(page);

		await expect(getCard(page, 'Gimlet', getList(page, /^Ready now\b/))).toBeVisible();
	});

	test('says so', async ({ page }) => {
		await addSimpleSyrup(page);

		await expect(page.getByText('Simple Syrup added to your shelf')).toBeVisible();
	});

	test('is still on the shelf after a reload', async ({ page }) => {
		await addSimpleSyrup(page);
		await expect.poll(() => readSavedShelf(page)).toContain('simple-syrup');
		await page.reload();

		await expect(getCard(page, 'Gimlet', getList(page, /^Ready now\b/))).toBeVisible();
	});

	test('can be undone', async ({ page }) => {
		await addSimpleSyrup(page);
		await expect(getCard(page, 'Gimlet', getList(page, /^Ready now\b/))).toBeVisible();

		await page
			.getByRole('button', {
				name: 'Undo',
			})
			.click();

		await expect(getCard(page, 'Gimlet', getList(page, /^1 ingredient away\b/))).toBeVisible();
	});

	test('undone, stays off the shelf after a reload', async ({ page }) => {
		await addSimpleSyrup(page);
		await expect.poll(() => readSavedShelf(page)).toContain('simple-syrup');

		await page
			.getByRole('button', {
				name: 'Undo',
			})
			.click();

		await expect.poll(() => readSavedShelf(page)).not.toContain('simple-syrup');
		await page.reload();

		await expect(getCard(page, 'Gimlet', getList(page, /^1 ingredient away\b/))).toBeVisible();
	});

	test('undone after an untick on the shelf, stays off the shelf', async ({ page }) => {
		await addSimpleSyrup(page);

		await page
			.getByRole('navigation')
			.getByRole('link', {
				name: /^Shelf\b/,
			})
			.click();

		const syrup = page.getByRole('checkbox', {
			name: /^Simple Syrup\b/,
		});

		await syrup.uncheck();

		// The toast outlives the page it was raised on.
		await page
			.getByRole('button', {
				name: 'Undo',
			})
			.click();

		await expect(syrup).not.toBeChecked();
	});
});
