/* A user likes or dislikes a cocktail on its page, and can take either back;
   the choice is still there after a reload. A disliked cocktail stays out of
   their lists, the home page's ready count, Buy next and other cocktails'
   Similar lists, while name search still finds it, so the dislike can be taken
   back. */

import { expect, test, type Page } from '@playwright/test';
import { getCard, getList, getSearchBox, openCocktail, PHOTO_HOST } from '#e2e/cocktail-page.ts';
import { readSavedRatings, refuseStorage, STORAGE_NOTICE } from '#e2e/browser-storage.ts';

// Makes Gimlet and Tom Macy's Gimlet, nothing else.
const READY_GIMLET = ['gin', 'lime-juice', 'simple-syrup'];
// Six cocktails are 1 away, Gimlet among them.
const GIN_AND_LIME = ['gin', 'lime-juice'];
// Buy next: the gins make Gin & Tonic ready, Apple Brandy Calvados & Tonic,
// Becherovka only Beton.
const TONIC = ['tonic'];
const DISLIKED_NOTE = 'You disliked this cocktail, so it stays out of your results and Buy next.';

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

function getRatingButton(page: Page, name: 'Like' | 'Dislike') {
	return page
		.getByRole('group', {
			name: 'Rate this cocktail',
		})
		.getByRole('button', {
			name,
			exact: true,
		});
}

async function rate(page: Page, name: 'Like' | 'Dislike') {
	// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
	await expect(getRatingButton(page, name)).toBeVisible();
	await getRatingButton(page, name).click();
}

async function dislike(page: Page, cocktailId: string, shelf: string[]) {
	await openCocktail(page, cocktailId, shelf);
	await rate(page, 'Dislike');
}

function getSimilar(page: Page) {
	return getList(page, /^Similar cocktails$/);
}

async function goTo(page: Page, link: 'Home' | 'All cocktails' | 'Shelf') {
	await page
		.getByRole('link', {
			name: link,
			exact: true,
		})
		.click();
}

test.describe('on a cocktail’s page', () => {
	test('Like marks it as liked', async ({ page }) => {
		await openCocktail(page, 'gimlet', []);

		await rate(page, 'Like');

		await expect(getRatingButton(page, 'Like')).toHaveAttribute('aria-pressed', 'true');
	});

	test('Dislike marks it as disliked', async ({ page }) => {
		await openCocktail(page, 'gimlet', []);

		await rate(page, 'Dislike');

		await expect(getRatingButton(page, 'Dislike')).toHaveAttribute('aria-pressed', 'true');
	});

	test('Like again takes the like back', async ({ page }) => {
		await openCocktail(page, 'gimlet', []);
		await rate(page, 'Like');

		await rate(page, 'Like');

		await expect(getRatingButton(page, 'Like')).toHaveAttribute('aria-pressed', 'false');
	});

	test('Dislike takes the place of a like', async ({ page }) => {
		await openCocktail(page, 'gimlet', []);
		await rate(page, 'Like');

		await rate(page, 'Dislike');

		await expect(getRatingButton(page, 'Like')).toHaveAttribute('aria-pressed', 'false');
	});

	test('a dislike says the cocktail stays out of your results and Buy next', async ({ page }) => {
		await dislike(page, 'gimlet', []);

		await expect(page.getByText(DISLIKED_NOTE)).toBeVisible();
	});

	test('taking a dislike back takes that note away', async ({ page }) => {
		await dislike(page, 'gimlet', []);
		await expect(page.getByText(DISLIKED_NOTE)).toBeVisible();

		await rate(page, 'Dislike');

		await expect(page.getByText(DISLIKED_NOTE)).toHaveCount(0);
	});

	test('a dislike is still there after a reload', async ({ page }) => {
		await dislike(page, 'gimlet', []);
		await expect.poll(() => readSavedRatings(page)).toContain('gimlet');

		await page.reload();

		await expect(getRatingButton(page, 'Dislike')).toHaveAttribute('aria-pressed', 'true');
	});

	test('a rating taken back stays gone after a reload', async ({ page }) => {
		await openCocktail(page, 'gimlet', []);
		await rate(page, 'Like');
		await expect.poll(() => readSavedRatings(page)).toContain('gimlet');
		await rate(page, 'Like');
		await expect.poll(() => readSavedRatings(page)).not.toContain('gimlet');

		await page.reload();

		// The buttons render once the shelf and ratings have loaded, so this reads the loaded state.
		await expect(getRatingButton(page, 'Like')).toHaveAttribute('aria-pressed', 'false');
	});
});

test.describe('a disliked cocktail', () => {
	test('leaves its list on /cocktails', async ({ page }) => {
		await dislike(page, 'gimlet', GIN_AND_LIME);

		await goTo(page, 'All cocktails');

		await expect(
			getList(page, /^1 ingredient away\b/).getByRole('heading', {
				level: 2,
			}),
		).toHaveText(/^1 ingredient away\s*5$/);
	});

	test('no longer counts as ready on the home page', async ({ page }) => {
		await dislike(page, 'gimlet', READY_GIMLET);

		await goTo(page, 'Home');

		await expect(
			getList(page, /^Ready now\b/).getByRole('heading', {
				level: 2,
			}),
		).toHaveText(/^Ready now\s*1$/);
	});

	test('no longer counts toward Buy next', async ({ page }) => {
		await dislike(page, 'beton', TONIC);

		await goTo(page, 'Home');

		await expect(getList(page, /^Buy next\b/).getByRole('button')).toHaveText([
			'Navy Strength Gin',
			'Old Tom Gin',
			'Gin',
			'Apple Brandy',
		]);
	});

	test('leaves the Similar list of a cocktail like it, for the next most similar', async ({
		page,
	}) => {
		await dislike(page, 'batanga', []);

		await getSimilar(page)
			.getByRole('link', {
				name: 'Margarita',
				exact: true,
			})
			.click();

		await expect(getSimilar(page).getByRole('link')).toHaveText([
			'Pinky Gonzales',
			'Frozen Margarita',
			'Matador',
			'Mezcal Margarita',
			'Tequila Matador',
		]);
	});

	test('still lists the cocktails like it on its own page', async ({ page }) => {
		await dislike(page, 'batanga', []);

		await expect(getSimilar(page).getByRole('link')).toHaveText([
			'Cuba Libre',
			'Margarita',
			'Tequila Matador',
			'Tommy’s Margarita',
			'Ancho Problem',
		]);
	});

	test('leaves what Similar lists say other cocktails share', async ({ page }) => {
		// Only Sour Strawberry Highball names plain Tequila, which makes Tequila
		// the family of every tequila; without it, Tequila Blanco would be.
		await dislike(page, 'sour-strawberry-highball', []);
		await expect.poll(() => readSavedRatings(page)).toContain('sour-strawberry-highball');

		await page.goto('/cocktail/ancho-problem');

		await expect(
			getSimilar(page)
				.getByRole('listitem')
				.filter({
					has: page.getByRole('link', {
						name: 'Mexican Razor Blade',
						exact: true,
					}),
				})
				.getByText('Shares Tequila, Lime juice, Simple Syrup', {
					exact: true,
				}),
		).toBeVisible();
	});

	test('still turns up in a name search', async ({ page }) => {
		await dislike(page, 'gimlet', READY_GIMLET);
		await goTo(page, 'All cocktails');

		await getSearchBox(page).fill('Gimlet');

		await expect(getCard(page, 'Gimlet')).toBeVisible();
	});

	test('leaves the recipe counts on /shelf alone', async ({ page }) => {
		await dislike(page, 'gimlet', []);

		await goTo(page, 'Shelf');

		await expect(
			page.getByRole('listitem').filter({
				has: page.getByRole('checkbox', {
					name: /^Gin\b/,
				}),
			}),
		).toContainText('139 recipes');
	});
});

test.describe('when the browser refuses storage', () => {
	test.beforeEach(async ({ page }) => {
		await refuseStorage(page);
	});

	test('a rating still works for the visit', async ({ page }) => {
		await page.goto('/cocktail/gimlet');

		await rate(page, 'Like');

		await expect(getRatingButton(page, 'Like')).toHaveAttribute('aria-pressed', 'true');
	});

	test('one notice covers the shelf and the ratings', async ({ page }) => {
		await page.goto('/cocktail/gimlet');
		await rate(page, 'Like');
		await rate(page, 'Dislike');
		await expect(getRatingButton(page, 'Dislike')).toHaveAttribute('aria-pressed', 'true');

		// toHaveCount(1) passes on the first notice; give a late second one time to land.
		await page.waitForTimeout(500);

		await expect(page.getByText(STORAGE_NOTICE)).toHaveCount(1);
	});
});
