/* A user marks a bottle on their shelf as running low, and Home lists what to
   buy: a bottle that is empty stays on the list as Out until they press Bought
   or take it off. Until then it still counts as theirs, and Party says which
   bottles may not be enough. */

import { expect, test, type Page } from '@playwright/test';
import {
	bottle,
	exportBar,
	getBarBackupButton,
	importBar,
	IMPORTED,
	jsonFile,
	openOtherBrowser,
	openShelf,
	REFUSED,
	unexported,
} from '#e2e/bar-backup.ts';
import {
	readSavedParty,
	readSavedRunningLow,
	readSavedShelf,
	refuseStorage,
	stockShelf,
} from '#e2e/browser-storage.ts';
import { getList, PHOTO_HOST } from '#e2e/cocktail-page.ts';

const NEGRONI = ['gin', 'campari', 'sweet-vermouth'];

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

/** The button on a ticked bottle's row on /shelf; German pages pass their own label. */
function getLowButton(page: Page, name: string, label = 'Running low') {
	return page.getByRole('button', {
		name: `${label}: ${name}`,
		exact: true,
	});
}

async function pressLow(page: Page, name: string, label?: string) {
	// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
	await expect(getLowButton(page, name, label)).toBeVisible();
	await getLowButton(page, name, label).click();
}

/** Saves this shelf and marks some of its bottles as running low, by their names on /shelf. */
async function stockRunningLow(page: Page, shelf: string[], names: string[]) {
	await stockShelf(page, shelf);
	await page.goto('/shelf');

	for (const name of names) await pressLow(page, name);

	await expect.poll(() => readSavedRunningLow(page)).toHaveLength(names.length);
}

/** Unticks a bottle on /shelf, which is open. */
async function finish(page: Page, name: RegExp, id: string) {
	await bottle(page, name).uncheck();
	await expect.poll(() => readSavedShelf(page)).not.toContain(id);
}

/** Home's list of what to buy. */
function getRunningLow(page: Page, title = /^Running low\b/) {
	return getList(page, title);
}

function getRows(page: Page) {
	return getRunningLow(page).getByRole('listitem');
}

function getBought(page: Page, name: string) {
	return getRunningLow(page).getByRole('button', {
		name: `Bought: ${name}`,
		exact: true,
	});
}

/** The X on a bottle's row in that list. */
function getTakeOff(page: Page, name: string) {
	return getRunningLow(page).getByRole('button', {
		name: `Take ${name} off the list`,
		exact: true,
	});
}

/** Undo on the toast that says this. */
async function pressUndo(page: Page, message: string) {
	await page
		.getByRole('listitem')
		.filter({
			hasText: message,
		})
		.getByRole('button', {
			name: 'Undo',
			exact: true,
		})
		.click();
}

/** An ingredient's row in /party's Amounts. */
function getAmountRow(page: Page, name: RegExp) {
	return getList(page, /^Amounts$/).getByRole('row', {
		name,
	});
}

async function openPartyWithNegroni(page: Page) {
	await page.goto('/cocktail/negroni');

	await page
		.getByRole('button', {
			name: 'Add to party',
			exact: true,
		})
		.click();

	await expect.poll(() => readSavedParty(page)).toHaveLength(1);
	await page.goto('/party');
}

const OUT_OF_CAMPARI = [/^\s*Campari\s*Out\s*Bought\s*$/, /^\s*Gin\s*Bought\s*$/];
const OUT_OF_GIN = /^\s*Gin\s*Out\s*Bought\s*$/;
const GIN_IS_LOW = /^\s*Gin\s*Bought\s*$/;
const SWEET_VERMOUTH_IS_LOW = /^\s*Sweet Vermouth\s*Bought\s*$/;

test('a bottle you mark as running low on Shelf is on Home’s list of what to buy', async ({
	page,
}) => {
	await stockShelf(page, NEGRONI);
	await page.goto('/');
	await expect(getList(page, /^Ready now\b/)).toBeVisible();
	await expect.soft(getRunningLow(page)).toHaveCount(0);

	await page.goto('/shelf');
	await expect(getLowButton(page, 'Gin')).toHaveAttribute('aria-pressed', 'false');
	await expect.soft(getLowButton(page, 'Gin')).toHaveText('Low');
	// Only a ticked bottle can run low.
	await expect.soft(getLowButton(page, 'Vodka')).toHaveCount(0);

	await pressLow(page, 'Gin');
	await pressLow(page, 'Campari');

	await expect.soft(getLowButton(page, 'Gin')).toHaveAttribute('aria-pressed', 'true');
	await expect.soft(bottle(page, /^Gin\b/)).toBeChecked();
	await expect.poll(() => readSavedRunningLow(page)).toEqual(['campari', 'gin']);

	await page.goto('/');

	await expect(getRows(page)).toHaveText([/^\s*Campari\s*Bought\s*$/, GIN_IS_LOW]);
	await expect.soft(getRunningLow(page).getByRole('heading')).toHaveText(/^Running low\s*2$/);

	// Above Buy next, and each still counts as a bottle you own.
	const headings = page.getByRole('heading', {
		level: 2,
	});

	await expect.soft(headings.nth(0)).toHaveText(/^Ready now\b/);
	await expect.soft(headings.nth(1)).toHaveText(/^Running low\b/);
	await expect.soft(headings.nth(2)).toHaveText(/^\s*Buy next\b/);

	await expect
		.soft(
			getList(page, /^On my shelf\b/)
				.getByRole('heading')
				.first(),
		)
		.toHaveText(/^On my shelf\s*3$/);

	await page.goto('/shelf');
	await expect(getLowButton(page, 'Gin')).toHaveAttribute('aria-pressed', 'true');
	await pressLow(page, 'Gin');

	await expect.soft(getLowButton(page, 'Gin')).toHaveAttribute('aria-pressed', 'false');
	await expect.poll(() => readSavedRunningLow(page)).toEqual(['campari']);
});

test('a bottle that is empty stays on the list as Out until you buy it', async ({ page }) => {
	// The only bottle, so Home has an empty shelf to show once it is gone.
	await stockRunningLow(page, ['gin'], ['Gin']);
	await finish(page, /^Gin\b/, 'gin');
	await expect.soft(getLowButton(page, 'Gin')).toHaveCount(0);

	await page.goto('/');

	await expect(getRows(page)).toHaveText([OUT_OF_GIN]);

	await getBought(page, 'Gin').click();

	await expect(getRunningLow(page)).toHaveCount(0);
	await expect.poll(() => readSavedShelf(page)).toEqual(['gin']);
	await expect.poll(() => readSavedRunningLow(page)).toEqual([]);

	await pressUndo(page, 'Gin bought');

	await expect(getRows(page)).toHaveText([OUT_OF_GIN]);
	await expect.poll(() => readSavedShelf(page)).toEqual([]);
	await expect.poll(() => readSavedRunningLow(page)).toEqual(['gin']);
});

test('Bought and the X take a bottle off the list, and Undo puts it back', async ({ page }) => {
	await stockRunningLow(page, NEGRONI, ['Gin', 'Campari']);
	await finish(page, /^Campari\b/, 'campari');
	await page.goto('/');
	await expect(getRows(page)).toHaveText(OUT_OF_CAMPARI);

	await getBought(page, 'Gin').click();

	await expect(getRows(page)).toHaveText([OUT_OF_CAMPARI[0]]);
	await expect.poll(() => readSavedShelf(page)).toContain('gin');

	await pressUndo(page, 'Gin bought');

	await expect(getRows(page)).toHaveText(OUT_OF_CAMPARI);

	await getTakeOff(page, 'Campari').click();

	await expect(getRows(page)).toHaveText([GIN_IS_LOW]);
	await expect.poll(() => readSavedRunningLow(page)).toEqual(['gin']);
	expect.soft(await readSavedShelf(page)).not.toContain('campari');

	await pressUndo(page, 'Campari taken off the list');

	await expect(getRows(page)).toHaveText(OUT_OF_CAMPARI);
	await expect.poll(() => readSavedRunningLow(page)).toEqual(['campari', 'gin']);
});

test('double-clicking Bought or the X takes only that bottle off the list', async ({ page }) => {
	await stockRunningLow(page, NEGRONI, ['Gin', 'Campari', 'Sweet Vermouth']);
	await page.goto('/');

	// Each time the next row moves up under the pointer, where the second click lands.
	await getBought(page, 'Campari').dblclick();

	await expect(getRows(page)).toHaveText([GIN_IS_LOW, SWEET_VERMOUTH_IS_LOW]);

	await getTakeOff(page, 'Gin').dblclick();

	await expect(getRows(page)).toHaveText([SWEET_VERMOUTH_IS_LOW]);
	await expect.poll(() => readSavedRunningLow(page)).toEqual(['sweet-vermouth']);
});

test('taking a bottle off your shelf on Home leaves it Out, and Undo keeps its mark', async ({
	page,
}) => {
	await stockRunningLow(page, NEGRONI, ['Gin']);
	await page.goto('/');
	await expect(getRows(page)).toHaveText([GIN_IS_LOW]);

	await page
		.getByRole('button', {
			name: 'Remove Gin from your shelf',
			exact: true,
		})
		.click();

	await expect(getRows(page)).toHaveText([OUT_OF_GIN]);

	await pressUndo(page, 'Gin removed from your shelf');

	await expect(getRows(page)).toHaveText([GIN_IS_LOW]);
	await expect.poll(() => readSavedRunningLow(page)).toEqual(['gin']);
});

test('a bottle that is Out leaves the list however it comes back to your shelf', async ({
	page,
}) => {
	await stockRunningLow(page, NEGRONI, ['Gin']);
	await finish(page, /^Gin\b/, 'gin');
	await openPartyWithNegroni(page);
	await expect(getAmountRow(page, /^Gin\b/)).toContainText('Buy');

	await getList(page, /^Missing bottles$/)
		.getByRole('button', {
			name: 'Add Gin to your shelf',
			exact: true,
		})
		.click();

	await expect(getAmountRow(page, /^Gin\b/)).toContainText('On your shelf');
	await expect.poll(() => readSavedRunningLow(page)).toEqual([]);

	await pressUndo(page, 'Gin added to your shelf');

	await expect(getAmountRow(page, /^Gin\b/)).toContainText('Buy');
	await expect.poll(() => readSavedRunningLow(page)).toEqual(['gin']);

	await page.goto('/shelf');
	await bottle(page, /^Gin\b/).check();

	await expect(getLowButton(page, 'Gin')).toHaveAttribute('aria-pressed', 'false');
	await expect.poll(() => readSavedRunningLow(page)).toEqual([]);
});

test('Party says which of your bottles are running low', async ({ page }) => {
	await stockRunningLow(page, NEGRONI, ['Gin']);
	await openPartyWithNegroni(page);

	await expect(getAmountRow(page, /^Gin\b/)).toContainText('Running low');
	await expect.soft(getAmountRow(page, /^Gin\b/)).not.toContainText('On your shelf');
	await expect.soft(getAmountRow(page, /^Campari\b/)).toContainText('On your shelf');

	// Some is left, so it is not one to buy and the cocktail is still Ready.
	await expect
		.soft(getList(page, /^Missing bottles$/).getByText(/^You have every bottle/))
		.toBeVisible();

	await expect
		.soft(
			page.getByText('Ready', {
				exact: true,
			}),
		)
		.toBeVisible();
});

test.describe('on a 320 px phone in German', () => {
	test.use({
		viewport: {
			width: 320,
			height: 700,
		},
	});

	function isPageFitting(page: Page) {
		return page.evaluate(
			() => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
		);
	}

	test('it is called “Wird knapp” and fits', async ({ page }) => {
		// Passionsfruchtsirup is among the longest names a row has to hold.
		await stockShelf(page, ['gin', 'passionfruit-syrup']);
		await page.goto('/de/shelf');
		await pressLow(page, 'Passionsfruchtsirup', 'Wird knapp');
		await pressLow(page, 'Gin', 'Wird knapp');
		await expect.soft(getLowButton(page, 'Gin', 'Wird knapp')).toHaveText('Knapp');

		const row = page.getByRole('listitem').filter({
			has: bottle(page, /^Passionsfruchtsirup\b/),
		});

		expect
			.soft(
				await row.evaluate((element) =>
					[element, ...element.querySelectorAll('label, button, a')].every(
						(part) =>
							part.scrollWidth <= part.clientWidth &&
							part.getBoundingClientRect().right <= element.getBoundingClientRect().right,
					),
				),
			)
			.toBe(true);

		expect.soft(await isPageFitting(page)).toBe(true);

		// "Gin" and its count: German has another bottle whose name starts with Gin.
		await finish(page, /^Gin\s*\d/, 'gin');
		await page.goto('/de');

		const list = getRunningLow(page, /^Wird knapp\b/);

		await expect(list.getByRole('listitem')).toHaveText([
			/^\s*Gin\s*Leer\s*Gekauft\s*$/,
			/^\s*Passionsfruchtsirup\s*Gekauft\s*$/,
		]);

		await expect
			.soft(
				list.getByRole('button', {
					name: 'Gin von der Liste nehmen',
					exact: true,
				}),
			)
			.toBeVisible();

		// Bought and the X stay side by side, however long the name.
		const bought = await list
			.getByRole('button', {
				name: 'Gekauft: Passionsfruchtsirup',
				exact: true,
			})
			.boundingBox();

		const drop = await list
			.getByRole('button', {
				name: 'Passionsfruchtsirup von der Liste nehmen',
				exact: true,
			})
			.boundingBox();

		expect.soft(drop?.x).toBeGreaterThan(bought?.x ?? Number.NaN);
		expect.soft(Math.abs((drop?.y ?? Number.NaN) - (bought?.y ?? Number.NaN))).toBeLessThan(10);
		expect(await isPageFitting(page)).toBe(true);
	});
});

test.describe('your bar file', () => {
	test('brings what is running low to another browser, in place of what it had', async ({
		page,
		browser,
	}) => {
		await stockRunningLow(page, NEGRONI, ['Gin', 'Campari']);
		await finish(page, /^Campari\b/, 'campari');
		const file = await exportBar(page);
		const other = await openOtherBrowser(browser);
		await stockRunningLow(other, ['vodka'], ['Vodka']);
		await importBar(other, file);
		await expect.poll(() => readSavedRunningLow(other)).toEqual(['campari', 'gin']);
		await other.goto('/');

		await expect(getRows(other)).toHaveText(OUT_OF_CAMPARI);
	});

	test('once exported, has the export reminder count the marks you change after it', async ({
		page,
	}) => {
		await stockRunningLow(page, NEGRONI, ['Gin', 'Campari', 'Sweet Vermouth']);
		await exportBar(page);

		for (const name of ['Gin', 'Campari', 'Sweet Vermouth']) await pressLow(page, name);

		await expect.poll(() => readSavedRunningLow(page)).toEqual([]);
		// The last export is read back from storage; one saved without its marks would count no change.
		await page.reload();

		await expect(getBarBackupButton(page)).toHaveAccessibleDescription(unexported(3));
	});

	test('from before the list still ticks its bottles, and empties the list', async ({ page }) => {
		await stockRunningLow(page, ['vodka'], ['Vodka']);

		await importBar(
			page,
			jsonFile({
				app: 'backbar',
				version: 5,
				shelf: ['gin', 'vodka'],
				ratings: [],
				cocktails: [],
				notes: [],
				party: [],
				made: [],
			}),
		);

		await expect(page.getByText(IMPORTED)).toBeVisible();
		await expect(bottle(page, /^Gin\b/)).toBeChecked();
		await expect(getLowButton(page, 'Vodka')).toHaveAttribute('aria-pressed', 'false');
	});

	test('without its list is refused', async ({ page }) => {
		await openShelf(page);

		const exported = JSON.parse((await exportBar(page)).buffer.toString()) as Record<
			string,
			unknown
		>;

		delete exported.runningLow;

		await importBar(page, jsonFile(exported));

		await expect(page.getByText(REFUSED)).toBeVisible();
	});
});

test.describe('in a browser that cannot save', () => {
	test('a bottle you mark is on the list for the visit', async ({ page }) => {
		await refuseStorage(page);
		await openShelf(page);
		await bottle(page, /^Gin\b/).check();
		await pressLow(page, 'Gin');

		await page
			.getByRole('banner')
			.getByRole('link', {
				name: 'Home',
				exact: true,
			})
			.click();

		await expect(getRows(page)).toHaveText([GIN_IS_LOW]);
	});
});
