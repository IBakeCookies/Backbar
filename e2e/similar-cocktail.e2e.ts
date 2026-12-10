/* A user reading a cocktail's page sees the five cocktails most like it, by
   the share of ingredients the two have in common, a variant counting as its
   family, and that share as a percent; one sharing less than a quarter is left
   out, unless none shares that much (a disliked one keeps its place:
   e2e/disliked-cocktail.e2e.ts). Each one says what the two share and whether
   the shelf makes it, and opens with one click. In German at
   /de/cocktail/<id>. */

import { expect, test, type Page } from '@playwright/test';
import { getSimilar, openCocktail, openSimilar, PHOTO_HOST } from '#e2e/cocktail-page.ts';

const READY_MARGARITA = ['tequila-blanco', 'triple-sec', 'lime-juice'];
// "75%", or "75 %" in German.
const PERCENT = /^\d+\s?%$/;
// Batanga is Margarita's Tequila and Lime juice, plus Cola.
const READY_BATANGA = [...READY_MARGARITA, 'cola'];

function getRow(page: Page, name: string, title?: RegExp) {
	return getSimilar(page, title)
		.getByRole('listitem')
		.filter({
			has: page.getByRole('link', {
				name,
				exact: true,
			}),
		});
}

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

test.describe('on a cocktail’s page', () => {
	test('lists the five cocktails that share the most with it, closest first', async ({ page }) => {
		// Counting Margarita's optional Agave Syrup would put Tommy's Margarita
		// second; Mezcal Margarita shares Orange Curaçao through Cointreau.
		await openCocktail(page, 'margarita', []);

		await expect(getSimilar(page).getByRole('link')).toHaveText([
			'Pinky Gonzales',
			'Frozen Margarita',
			'Batanga',
			'Matador',
			'Mezcal Margarita',
		]);
	});

	test('says how alike each one is', async ({ page }) => {
		await openCocktail(page, 'margarita', []);

		await expect(getSimilar(page).getByText(PERCENT)).toHaveText([
			'75%',
			'60%',
			'50%',
			'50%',
			'50%',
		]);
	});

	test('leaves out one sharing less than a quarter of the ingredients', async ({ page }) => {
		// Only Gemišt shares a quarter or more of Kir's (its White wine, a third).
		await openCocktail(page, 'kir', []);

		await expect(getSimilar(page).getByRole('link')).toHaveText(['Gemišt']);
	});

	test('lists the five most alike when none shares a quarter', async ({ page }) => {
		await openCocktail(page, 'pimms-cup', []);

		await expect(getSimilar(page).getByRole('link')).toHaveCount(5);
	});

	test('says what each one shares with it, by family', async ({ page }) => {
		// Mezcal Margarita's Cointreau and Margarita's Triple Sec are both Orange Curaçao.
		await openCocktail(page, 'margarita', []);

		await expect(
			getRow(page, 'Mezcal Margarita').getByText('Shares Orange Curaçao, Lime juice', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('marks one your shelf makes as ready', async ({ page }) => {
		await openCocktail(page, 'margarita', READY_BATANGA);

		await expect(
			getRow(page, 'Batanga').getByText('Ready', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('says how many ingredients one is missing', async ({ page }) => {
		// Frozen Margarita also asks for Orange juice and Agave Syrup.
		await openCocktail(page, 'margarita', READY_MARGARITA);

		await expect(
			getRow(page, 'Frozen Margarita').getByText('2 missing', {
				exact: true,
			}),
		).toBeVisible();
	});
});

test.describe('opening a similar cocktail', () => {
	test('shows its page', async ({ page }) => {
		await openCocktail(page, 'margarita', []);

		await openSimilar(page, 'Batanga');

		await expect(
			page.getByRole('heading', {
				level: 1,
				name: 'Batanga',
			}),
		).toBeVisible();
	});

	test('lists the cocktails similar to it', async ({ page }) => {
		await openCocktail(page, 'margarita', []);

		await openSimilar(page, 'Batanga');

		await expect(getSimilar(page).getByRole('link')).toHaveText([
			'Cuba Libre',
			'Margarita',
			'Tequila Matador',
			'Tommy’s Margarita',
			'Ancho Problem',
		]);
	});

	test('starts its story folded, whatever was unfolded before', async ({ page }) => {
		// Both Margarita's and Batanga's stories are long enough to fold.
		await openCocktail(page, 'margarita', []);

		await page
			.getByRole('button', {
				name: 'Read more',
			})
			.click();

		await openSimilar(page, 'Batanga');

		await expect(
			page.getByRole('button', {
				name: 'Read more',
			}),
		).toBeVisible();
	});
});

test.describe('in German', () => {
	const SIMILAR_DE = /^Ähnliche Cocktails$/;

	test('says what each one shares in German', async ({ page }) => {
		await page.goto('/de/cocktail/margarita');

		await expect(
			getRow(page, 'Mezcal Margarita', SIMILAR_DE).getByText(
				'Gemeinsam: Orange Curaçao, Limettensaft',
				{
					exact: true,
				},
			),
		).toBeVisible();
	});

	test('says how alike each one is in German', async ({ page }) => {
		await page.goto('/de/cocktail/margarita');

		await expect(getSimilar(page, SIMILAR_DE).getByText(PERCENT).first()).toHaveText(/^75\s%$/);
	});

	test('a similar cocktail opens its German page', async ({ page }) => {
		await page.goto('/de/cocktail/margarita');

		await openSimilar(page, 'Batanga', SIMILAR_DE);

		await expect(page).toHaveURL(/\/de\/cocktail\/batanga$/);
	});
});
