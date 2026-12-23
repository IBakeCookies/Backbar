/* A user likes or dislikes a cocktail on its page, and can take either back;
   the choice is still there after a reload. A disliked cocktail keeps its
   place in their lists (e2e/disliked-cocktail.e2e.ts); name search finds it, and /shelf's
   recipe counts and what Similar says cocktails share ignore the dislike. */

import { expect, test, type Page } from '@playwright/test';
import {
	getCard,
	getRatingButton,
	getSearchBox,
	getSimilar,
	openCocktail,
	PHOTO_HOST,
	rate,
} from '#e2e/cocktail-page.ts';
import { readSavedRatings, refuseStorage, STORAGE_NOTICE } from '#e2e/browser-storage.ts';

// Makes Gimlet and Tom Macy's Gimlet, nothing else.
const READY_GIMLET = ['gin', 'lime-juice', 'simple-syrup'];

const DISLIKED_NOTE =
	'You disliked this cocktail. It keeps its place in your lists, marked with a thumbs down, and Buy next ranks bottles without it.';

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

async function dislike(page: Page, cocktailId: string, shelf: string[]) {
	await openCocktail(page, cocktailId, shelf);
	await rate(page, 'Dislike');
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

	test('double-clicking Like leaves the cocktail liked', async ({ page }) => {
		await openCocktail(page, 'gimlet', []);
		await expect(getRatingButton(page, 'Like')).toBeVisible();

		await getRatingButton(page, 'Like').dblclick();

		await expect.poll(() => readSavedRatings(page)).toContain('gimlet');
		await expect(getRatingButton(page, 'Like')).toHaveAttribute('aria-pressed', 'true');
	});

	test('Dislike takes the place of a like', async ({ page }) => {
		await openCocktail(page, 'gimlet', []);
		await rate(page, 'Like');

		await rate(page, 'Dislike');

		await expect(getRatingButton(page, 'Like')).toHaveAttribute('aria-pressed', 'false');
	});

	test('a dislike says the cocktail keeps its place, and Buy next ranks without it', async ({
		page,
	}) => {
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
		).toContainText('152');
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
		const notice = page.getByText(STORAGE_NOTICE);

		await page.goto('/cocktail/gimlet');
		// Counted while young: the notice times out after 4 s, and a slow runner spends that on the clicks.
		await expect(notice).toHaveCount(1);
		await rate(page, 'Like');
		await rate(page, 'Dislike');
		await expect(getRatingButton(page, 'Dislike')).toHaveAttribute('aria-pressed', 'true');

		// Give a late second notice time to land; the first may be gone by now.
		await page.waitForTimeout(500);

		expect(await notice.count()).toBeLessThanOrEqual(1);
	});
});
