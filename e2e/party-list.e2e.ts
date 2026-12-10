/* A user planning a party puts cocktails on a party list with "Add to party"
   on each cocktail's page, and finds them on /party, a fourth nav item. Each
   pick has its own servings, set with − and + from one, and a Remove button.
   The list is saved in their browser and travels in the bar backup file; in a
   browser that cannot save, it lasts the visit. */

import { expect, test, type Page } from '@playwright/test';
import { readSavedParty, refuseStorage, stockRatings, stockShelf } from '#e2e/browser-storage.ts';
import {
	bottle,
	exportBar,
	importBar,
	jsonFile,
	openOtherBrowser,
	openShelf,
	REFUSED,
} from '#e2e/bar-backup.ts';
import { PHOTO_HOST } from '#e2e/cocktail-page.ts';
import catalogue from '#lib/data/catalogue/catalogue.json' with { type: 'json' };

type SavedPick = {
	cocktailId: string;
	servings: number;
};

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

function getPartyButton(page: Page, name: 'Add to party' | 'Remove from party') {
	return page.getByRole('button', {
		name,
		exact: true,
	});
}

async function pressPartyButton(page: Page, name: 'Add to party' | 'Remove from party') {
	// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
	await expect(getPartyButton(page, name)).toBeVisible();
	await getPartyButton(page, name).click();
}

async function readSavedPicks(page: Page) {
	return (await readSavedParty(page)) as SavedPick[];
}

/** Adds the cocktail from its page and waits for the save, so a reload or `goto` reads it back. */
async function pick(page: Page, cocktailId: string) {
	await page.goto(`/cocktail/${cocktailId}`);
	await pressPartyButton(page, 'Add to party');

	await expect
		.poll(async () => (await readSavedPicks(page)).map((saved) => saved.cocktailId))
		.toContain(cocktailId);
}

function getNavLink(page: Page, name: string) {
	return page
		.getByRole('navigation', {
			name: 'Main',
		})
		.getByRole('link', {
			name,
			exact: true,
		});
}

/** In-app, so the page shows the list held in memory, not one read back. */
async function openPartyFromNav(page: Page) {
	await expect(getNavLink(page, 'Party')).toBeVisible();
	await getNavLink(page, 'Party').click();
}

function getHeading(page: Page, name: string) {
	return page.getByRole('heading', {
		level: 1,
		name,
		exact: true,
	});
}

/** The picks, one list item each. */
function getPicks(page: Page) {
	return page
		.getByRole('list', {
			name: 'Party list',
		})
		.getByRole('listitem');
}

function getServings(page: Page, cocktail: string) {
	return page.getByRole('group', {
		name: `Servings of ${cocktail}`,
		exact: true,
	});
}

function getServingsButton(page: Page, cocktail: string, name: 'Fewer servings' | 'More servings') {
	return getServings(page, cocktail).getByRole('button', {
		name,
		exact: true,
	});
}

function getEmptyHint(page: Page) {
	return page.getByRole('link', {
		name: 'Browse cocktails',
		exact: true,
	});
}

test.describe('the nav', () => {
	test('Party opens your party list', async ({ page }) => {
		await page.goto('/');

		await openPartyFromNav(page);

		await expect(getHeading(page, 'Party list')).toBeVisible();
	});

	test.describe('on a 320 px phone', () => {
		test.use({
			viewport: {
				width: 320,
				height: 700,
			},
		});

		test('fits all four items', async ({ page }) => {
			// Terminal's monospace and a three-digit count beside Shelf: the widest English nav.
			await page.context().addCookies([
				{
					name: 'theme',
					value: 'terminal',
					url: 'http://localhost:4173',
				},
			]);

			await stockShelf(
				page,
				catalogue.ingredients
					.map((ingredient) => ingredient.id)
					.filter((id) => id !== 'water')
					.slice(0, 100),
			);

			await page.goto('/');

			const nav = page.getByRole('navigation', {
				name: 'Main',
			});

			await expect(
				nav.getByText('100', {
					exact: true,
				}),
			).toBeVisible();

			await expect(getNavLink(page, 'Party')).toBeVisible();

			expect(await nav.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
				true,
			);
		});
	});
});

test.describe('on a cocktail’s page', () => {
	test('Add to party puts the cocktail on your party list', async ({ page }) => {
		await page.goto('/cocktail/gimlet');
		await pressPartyButton(page, 'Add to party');

		await openPartyFromNav(page);

		await expect(getPicks(page)).toHaveText([/Gimlet/]);
	});

	test('once added, the button reads Remove from party', async ({ page }) => {
		await page.goto('/cocktail/gimlet');

		await pressPartyButton(page, 'Add to party');

		await expect(getPartyButton(page, 'Remove from party')).toBeVisible();
	});

	test('Remove from party takes it off your list', async ({ page }) => {
		await page.goto('/cocktail/gimlet');
		await pressPartyButton(page, 'Add to party');
		await pressPartyButton(page, 'Remove from party');

		await openPartyFromNav(page);

		await expect(getEmptyHint(page)).toBeVisible();
	});

	test('in German, the button reads “Zur Party hinzufügen”', async ({ page }) => {
		await page.goto('/de/cocktail/gimlet');

		await expect(
			page.getByRole('button', {
				name: 'Zur Party hinzufügen',
				exact: true,
			}),
		).toBeVisible();
	});
});

test.describe('your party list', () => {
	test('a cocktail you add is still on it after a reload', async ({ page }) => {
		await pick(page, 'gimlet');

		await page.goto('/party');

		await expect(getPicks(page)).toHaveText([/Gimlet/]);
	});

	test('lists your picks in name order', async ({ page }) => {
		await pick(page, 'negroni');
		await pick(page, 'daiquiri');

		await openPartyFromNav(page);

		await expect(getPicks(page)).toHaveText([/Daiquiri/, /Negroni/]);
	});

	test('a pick starts at one serving', async ({ page }) => {
		await pick(page, 'gimlet');

		await page.goto('/party');

		await expect(getServings(page, 'Gimlet')).toHaveText('1 serving');
	});

	test('the servings you set are still there after a reload', async ({ page }) => {
		await pick(page, 'gimlet');
		await page.goto('/party');
		await expect(getServingsButton(page, 'Gimlet', 'More servings')).toBeVisible();
		await getServingsButton(page, 'Gimlet', 'More servings').click();
		await getServingsButton(page, 'Gimlet', 'More servings').click();

		await expect
			.poll(() => readSavedPicks(page))
			.toContainEqual({
				cocktailId: 'gimlet',
				servings: 3,
			});

		await page.reload();

		await expect(getServings(page, 'Gimlet')).toHaveText('3 servings');
	});

	test('Fewer servings stops at one', async ({ page }) => {
		await pick(page, 'gimlet');

		await page.goto('/party');

		await expect(getServingsButton(page, 'Gimlet', 'Fewer servings')).toBeDisabled();
	});

	test('Remove takes the cocktail off it', async ({ page }) => {
		await pick(page, 'gimlet');
		await pick(page, 'negroni');
		await page.goto('/party');

		await page
			.getByRole('button', {
				name: 'Remove Gimlet',
				exact: true,
			})
			.click();

		await expect(getPicks(page)).toHaveText([/Negroni/]);
	});

	test('a cocktail you remove stays off it after a reload', async ({ page }) => {
		await pick(page, 'gimlet');
		await pick(page, 'negroni');
		await page.goto('/party');

		await page
			.getByRole('button', {
				name: 'Remove Gimlet',
				exact: true,
			})
			.click();

		await expect
			.poll(async () => (await readSavedPicks(page)).map((saved) => saved.cocktailId))
			.toEqual(['negroni']);

		await page.reload();

		await expect(getPicks(page)).toHaveText([/Negroni/]);
	});

	test('a pick’s name opens its page', async ({ page }) => {
		await pick(page, 'gimlet');
		await page.goto('/party');

		await getPicks(page)
			.getByRole('link', {
				name: 'Gimlet',
				exact: true,
			})
			.click();

		await expect(getHeading(page, 'Gimlet')).toBeVisible();
	});

	test('a cocktail you dislike stays on it', async ({ page }) => {
		// stockShelf creates the database the ratings go in.
		await stockShelf(page, []);

		await stockRatings(page, {
			gimlet: 'dislike',
		});

		await pick(page, 'gimlet');

		await page.goto('/party');

		await expect(getPicks(page)).toHaveText([/Gimlet/]);
	});

	test('with nothing on it, it links you to Cocktails', async ({ page }) => {
		await page.goto('/party');

		await expect(getEmptyHint(page)).toHaveAttribute('href', '/cocktails');
	});

	test.describe('before your bar has loaded', () => {
		// The page as the server paints it, before IndexedDB is read.
		test.use({
			javaScriptEnabled: false,
		});

		test('it does not say the list is empty', async ({ page }) => {
			await page.goto('/party');
			await expect(getHeading(page, 'Party list')).toBeVisible();

			await expect(getEmptyHint(page)).toHaveCount(0);
		});
	});
});

test.describe('your bar file', () => {
	test('brings your picks and their servings to another browser', async ({ page, browser }) => {
		await pick(page, 'gimlet');
		await page.goto('/party');
		await expect(getServingsButton(page, 'Gimlet', 'More servings')).toBeVisible();
		await getServingsButton(page, 'Gimlet', 'More servings').click();
		await getServingsButton(page, 'Gimlet', 'More servings').click();
		const file = await exportBar(page);
		const other = await openOtherBrowser(browser);
		await openShelf(other);

		await importBar(other, file);
		await openPartyFromNav(other);

		await expect(getServings(other, 'Gimlet')).toHaveText('3 servings');
	});

	test('replaces the party list the other browser had', async ({ page, browser }) => {
		await openShelf(page);
		const file = await exportBar(page);
		const other = await openOtherBrowser(browser);
		await pick(other, 'negroni');

		await importBar(other, file);
		await openPartyFromNav(other);

		await expect(getEmptyHint(other)).toBeVisible();
	});

	const VERSION_3_FILE = jsonFile({
		app: 'backbar',
		version: 3,
		shelf: ['gin'],
		ratings: [],
		cocktails: [],
		notes: [],
	});

	test('a version 3 file still ticks its bottles', async ({ page }) => {
		await openShelf(page);

		await importBar(page, VERSION_3_FILE);

		await expect(bottle(page, /^Gin\b/)).toBeChecked();
	});

	test('a version 3 file empties your party list', async ({ page }) => {
		await pick(page, 'negroni');

		await importBar(page, VERSION_3_FILE);
		await openPartyFromNav(page);

		await expect(getEmptyHint(page)).toBeVisible();
	});

	test('a file without its party list is refused', async ({ page }) => {
		await openShelf(page);

		const exported = JSON.parse((await exportBar(page)).buffer.toString()) as Record<
			string,
			unknown
		>;

		delete exported.party;

		await importBar(page, jsonFile(exported));

		await expect(page.getByText(REFUSED)).toBeVisible();
	});
});

test.describe('in a browser that cannot save', () => {
	test('your party list lasts the visit', async ({ page }) => {
		await refuseStorage(page);
		await page.goto('/cocktail/gimlet');
		await pressPartyButton(page, 'Add to party');

		await openPartyFromNav(page);

		await expect(getPicks(page)).toHaveText([/Gimlet/]);
	});
});
