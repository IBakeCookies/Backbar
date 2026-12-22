/* Someone new to Backbar starts with a basic bar: one press on the empty shelf's
   card puts 13 everyday bottles on it and shows what they mix, and they take off
   the ones they don't have. Undo takes the whole bar back. */

import { expect, test, type Page } from '@playwright/test';
import { readSavedShelf, refuseStorage, STORAGE_NOTICE } from '#e2e/browser-storage.ts';
import { bottle } from '#e2e/bar-backup.ts';
import { getList, getReadyNames, getShelfLink, PHOTO_HOST } from '#e2e/cocktail-page.ts';

// Sorted, as the saved shelf reads.
const STARTER_BAR = [
	'angostura-aromatic-bitters',
	'bourbon-whiskey',
	'campari',
	'club-soda',
	'gin',
	'lemon',
	'light-rum',
	'lime',
	'sugar',
	'sweet-vermouth',
	'tequila-blanco',
	'triple-sec',
	'vodka',
];

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

function getStartButton(page: Page, name = 'Start with a basic bar') {
	return page.getByRole('button', {
		name,
	});
}

async function startWithBasicBar(page: Page, name?: string) {
	// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
	await expect(getStartButton(page, name)).toBeVisible();
	await getStartButton(page, name).click();
}

function getOwnedHeading(page: Page) {
	return getList(page, /^On my shelf\b/).getByRole('heading', {
		level: 2,
	});
}

test('on Home, puts a basic bar on your shelf, and you take off what you do not have', async ({
	page,
}) => {
	await page.goto('/');
	await expect(getStartButton(page)).toBeVisible();

	await expect
		.soft(page.getByRole('main'))
		.toContainText(
			'Gin, Vodka, Light Rum, Bourbon Whiskey, Tequila Blanco, Triple Sec, Sweet Vermouth, Campari, Angostura aromatic bitters, Lime, Lemon, Sugar, Club soda',
		);

	await startWithBasicBar(page);

	await expect(getOwnedHeading(page)).toHaveText(/^On my shelf\s*13$/);
	await expect.soft(getReadyNames(page).first()).toHaveText('Americano');

	// One toast for the bar, not one per bottle.
	await expect
		.soft(page.getByText(/added to your shelf$/))
		.toHaveText(['13 bottles added to your shelf']);

	await expect.poll(() => readSavedShelf(page)).toEqual(STARTER_BAR);

	await page
		.getByRole('button', {
			name: 'Remove Campari from your shelf',
		})
		.click();

	await expect
		.poll(() => readSavedShelf(page))
		.toEqual(STARTER_BAR.filter((id) => id !== 'campari'));

	await page.reload();

	await expect(getOwnedHeading(page)).toHaveText(/^On my shelf\s*12$/);
});

test('Undo takes the whole basic bar off again', async ({ page }) => {
	await page.goto('/');
	await startWithBasicBar(page);
	await expect.poll(() => readSavedShelf(page)).toEqual(STARTER_BAR);

	await page
		.getByRole('button', {
			name: 'Undo',
		})
		.click();

	await expect(getStartButton(page)).toBeVisible();
	await expect.poll(() => readSavedShelf(page)).toEqual([]);
});

test('Undo leaves a bottle you ticked since', async ({ page }) => {
	await page.goto('/');
	await startWithBasicBar(page);
	await expect.poll(() => readSavedShelf(page)).toEqual(STARTER_BAR);

	// In-app, so the toast is still there; a tick on /shelf raises none of its own.
	await getShelfLink(page).click();
	await bottle(page, /^Cognac\b/).check();

	await page
		.getByRole('button', {
			name: 'Undo',
		})
		.click();

	await expect.poll(() => readSavedShelf(page)).toEqual(['cognac']);
});

test('on /cocktails, shows what the basic bar mixes without leaving the page', async ({ page }) => {
	await page.goto('/cocktails');
	await startWithBasicBar(page);

	await expect(getReadyNames(page).first()).toHaveText('Americano');
	await expect.soft(page).toHaveURL(/\/cocktails$/);
	await expect.soft(page.getByText('13 bottles added to your shelf')).toBeVisible();
});

test('starts with a basic bar in German', async ({ page }) => {
	const name = 'Mit einer Grundausstattung starten';

	await page.goto('/de');
	await expect(getStartButton(page, name)).toBeVisible();
	await expect.soft(page.getByRole('main')).toContainText('Gin, Wodka, Weißer Rum');
	await startWithBasicBar(page, name);

	await expect(page.getByText('13 Flaschen sind jetzt in deiner Bar')).toBeVisible();
});

test('in a browser that refuses storage, the basic bar works for the visit', async ({ page }) => {
	await refuseStorage(page);
	await page.goto('/');
	await startWithBasicBar(page);

	await expect(getOwnedHeading(page)).toHaveText(/^On my shelf\s*13$/);
	await expect.soft(page.getByText(STORAGE_NOTICE)).toHaveCount(1);
});
