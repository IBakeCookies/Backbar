/* On /cocktails, a user who can't decide presses Surprise me and lands on one
   cocktail they can mix right now, picked at random from Ready now under the
   filters they set, one they dislike only when no other is ready
   (e2e/disliked-cocktail.e2e.ts). The button sits in Ready now's heading and shows
   only while Ready now holds a cocktail. In German at /de/cocktails. */

import { expect, test, type Page } from '@playwright/test';
import {
	addFilter,
	getCard,
	getFilters,
	getList,
	getSearchBox,
	openCocktails,
	PHOTO_HOST,
	pickStrength,
	WELL_STOCKED,
} from '#e2e/cocktail-page.ts';
import { stockShelf } from '#e2e/browser-storage.ts';

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

function getSurprise(page: Page, name = 'Surprise me') {
	return getList(page, /^(Ready now|Jetzt mixbar)\b/).getByRole('button', {
		name,
		exact: true,
	});
}

async function surprise(page: Page, name?: string) {
	// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
	await expect(getSurprise(page, name)).toBeVisible();
	await getSurprise(page, name).click();
}

test('opens the one ready cocktail your filters leave', async ({ page }) => {
	await openCocktails(page, WELL_STOCKED);
	// Of the 14 this shelf mixes, only Daiquiri has Light Rum.
	await addFilter(page, 'With', 'light rum', 'Light Rum');

	await surprise(page);

	await expect(
		page.getByRole('heading', {
			level: 1,
			name: 'Daiquiri',
			exact: true,
		}),
	).toBeVisible();
});

test('Back from the surprise brings your filters back', async ({ page }) => {
	await openCocktails(page, WELL_STOCKED);
	await addFilter(page, 'With', 'light rum', 'Light Rum');
	await surprise(page);
	await expect(page).toHaveURL(/\/cocktail\/daiquiri$/);

	await page.goBack();

	await expect(
		getFilters(page).getByRole('button', {
			name: 'Remove filter Light Rum',
			exact: true,
		}),
	).toBeVisible();
});

test('is not shown while you search', async ({ page }) => {
	await openCocktails(page, WELL_STOCKED);
	await expect(getSurprise(page)).toBeVisible();

	await getSearchBox(page).fill('gimlet');

	// Page-wide: a search replaces the Ready now list, so a scoped look could never fail.
	await expect(
		page.getByRole('button', {
			name: 'Surprise me',
		}),
	).toHaveCount(0);
});

test('is not shown when your filters leave nothing ready', async ({ page }) => {
	await openCocktails(page, WELL_STOCKED);
	await expect(getSurprise(page)).toBeVisible();

	// Nothing this shelf mixes is non-alcoholic.
	await pickStrength(page, 'Non-alcoholic');

	await expect(getSurprise(page)).toHaveCount(0);
});

test('an empty shelf shows no Surprise me', async ({ page }) => {
	await openCocktails(page, []);

	await expect(
		page.getByRole('heading', {
			name: 'Your shelf is empty',
		}),
	).toBeVisible();

	await expect(
		page.getByRole('button', {
			name: 'Surprise me',
		}),
	).toHaveCount(0);
});

test('speaks German at /de/cocktails', async ({ page }) => {
	await stockShelf(page, WELL_STOCKED);
	await page.goto('/de/cocktails?with=light-rum');
	await expect(getCard(page, 'Daiquiri', getList(page, /^Jetzt mixbar\b/))).toBeVisible();

	await surprise(page, 'Überrasch mich');

	await expect(page).toHaveURL(/\/de\/cocktail\/daiquiri$/);
});
