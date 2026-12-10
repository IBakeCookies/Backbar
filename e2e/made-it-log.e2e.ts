/* A user who has just mixed a cocktail presses "I made it" on its page, and
   the page says how many times they have made it and when they last did. A
   wrong press is taken back with Undo, or later with the X beside that line,
   which takes back the last press. Home lists the cocktails they can mix
   now but have not made in 30 days or more, five at most, right after Ready
   now, and Your bar in numbers counts the five they made most. The log is saved in
   their browser and travels in the bar backup file; in a browser that cannot
   save, it lasts the visit. */

import { expect, test, type Page } from '@playwright/test';
import { readSavedMadeLog, refuseStorage, stockRatings, stockShelf } from '#e2e/browser-storage.ts';
import {
	bottle,
	exportBar,
	importBar,
	jsonFile,
	openOtherBrowser,
	openShelf,
	REFUSED,
} from '#e2e/bar-backup.ts';
import {
	getCard,
	getList,
	getSearchBox,
	openSimilar,
	PHONE,
	PHOTO_HOST,
	WELL_STOCKED,
	WIDE,
} from '#e2e/cocktail-page.ts';

// Midday in Berlin, so each is the same calendar day wherever the suite runs.
const NOV_1 = '2026-11-01T12:00:00+01:00';
const NOV_5 = '2026-11-05T12:00:00+01:00';
const NOV_8 = '2026-11-08T12:00:00+01:00';
const NOV_10 = '2026-11-10T12:00:00+01:00';
const NOV_11 = '2026-11-11T12:00:00+01:00';
const NOV_12 = '2026-11-12T12:00:00+01:00';
const NOV_20 = '2026-11-20T12:00:00+01:00';
const DEC_1 = '2026-12-01T12:00:00+01:00';
// 30 days after Nov 10, 29 after Nov 11.
const DEC_10 = '2026-12-10T12:00:00+01:00';

test.use({
	timezoneId: 'Europe/Berlin',
});

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

function getMadeButton(page: Page, name = 'I made it') {
	return page.getByRole('button', {
		name,
		exact: true,
	});
}

async function pressMade(page: Page, name?: string) {
	// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
	await expect(getMadeButton(page, name)).toBeVisible();
	await getMadeButton(page, name).click();
}

/** The line under the button; there is none for a cocktail never made. */
function getMadeLine(page: Page) {
	return page.getByText(/^Made (once|\d+ times), last on /);
}

/** The X beside the line. */
function getRemoveLast(page: Page, name = 'Remove the last time you made it') {
	return page.getByRole('button', {
		name,
		exact: true,
	});
}

function getUndo(page: Page) {
	return page.getByRole('button', {
		name: 'Undo',
	});
}

/** Presses I made it `times` on the cocktail's page on `day`, and waits until each press is saved. */
async function makeOn(page: Page, cocktailId: string, day: string, times = 1) {
	await page.clock.setFixedTime(day);
	await page.goto(`/cocktail/${cocktailId}`);

	for (let press = 0; press < times; press++) await pressMade(page);

	await expect
		.poll(
			async () =>
				(await readSavedMadeLog(page)).filter(
					(entry) => entry.cocktailId === cocktailId && entry.madeAt === Date.parse(day),
				).length,
		)
		.toBe(times);
}

async function openHome(page: Page, day = DEC_10) {
	await page.clock.setFixedTime(day);
	await page.goto('/');
}

function getNotMade(page: Page) {
	return getList(page, /^Not made in a while\b/);
}

function getNotMadeNames(page: Page) {
	return getNotMade(page).getByRole('link');
}

/** Inside Your bar in numbers, so a card of its own fails every test here. */
function getMostMade(page: Page, card = /^Your bar in numbers$/, part = 'Most made') {
	return getList(page, card).getByRole('region', {
		name: part,
		exact: true,
	});
}

test.describe('on a cocktail’s page', () => {
	test.beforeEach(async ({ page }) => {
		await stockShelf(page, []);
	});

	test('pressing I made it says you made it today', async ({ page }) => {
		await makeOn(page, 'margarita', NOV_10);

		await expect(getMadeLine(page)).toHaveText('Made once, last on Nov 10, 2026');
	});

	test('counts every time you made it', async ({ page }) => {
		await makeOn(page, 'margarita', NOV_10, 2);

		await expect(getMadeLine(page)).toHaveText('Made 2 times, last on Nov 10, 2026');
	});

	test('shows the last day you made it', async ({ page }) => {
		await makeOn(page, 'margarita', NOV_10);
		await page.clock.setFixedTime(NOV_12);

		await pressMade(page);

		await expect(getMadeLine(page)).toHaveText('Made 2 times, last on Nov 12, 2026');
	});

	test('never made, says nothing about it', async ({ page }) => {
		await page.goto('/cocktail/margarita');
		await expect(getMadeButton(page)).toBeVisible();

		await expect(getMadeLine(page)).toHaveCount(0);
	});

	test('says so', async ({ page }) => {
		await page.goto('/cocktail/margarita');

		await pressMade(page);

		await expect(page.getByText('Marked Margarita as made')).toBeVisible();
	});

	test('can be undone', async ({ page }) => {
		await page.goto('/cocktail/margarita');
		await pressMade(page);

		await getUndo(page).click();

		await expect(getMadeLine(page)).toHaveCount(0);
	});

	test('Undo takes back only that press', async ({ page }) => {
		await makeOn(page, 'margarita', NOV_10);
		await makeOn(page, 'margarita', NOV_12);

		await getUndo(page).click();

		await expect(getMadeLine(page)).toHaveText('Made once, last on Nov 10, 2026');
	});

	test('is still there after a reload', async ({ page }) => {
		await makeOn(page, 'margarita', NOV_10);

		await page.reload();

		await expect(getMadeLine(page)).toHaveText('Made once, last on Nov 10, 2026');
	});

	test('undone, stays undone after a reload', async ({ page }) => {
		await makeOn(page, 'margarita', NOV_10);
		await getUndo(page).click();
		await expect.poll(() => readSavedMadeLog(page)).toEqual([]);

		await page.reload();
		await expect(getMadeButton(page)).toBeVisible();

		await expect(getMadeLine(page)).toHaveCount(0);
	});

	test('the X takes back the last time you made it', async ({ page }) => {
		await makeOn(page, 'margarita', NOV_10);
		await makeOn(page, 'margarita', NOV_12);

		await getRemoveLast(page).click();

		await expect(getMadeLine(page)).toHaveText('Made once, last on Nov 10, 2026');
	});

	test('the X on the only time leaves nothing, after a reload too', async ({ page }) => {
		await makeOn(page, 'margarita', NOV_10);
		await getRemoveLast(page).click();
		await expect.poll(() => readSavedMadeLog(page)).toEqual([]);

		await page.reload();
		await expect(getMadeButton(page)).toBeVisible();

		await expect(getMadeLine(page)).toHaveCount(0);
	});

	test('in German, the X says “Das letzte Mal entfernen”', async ({ page }) => {
		await page.goto('/de/cocktail/margarita');

		await pressMade(page, 'Hab ich gemixt');

		await expect(getRemoveLast(page, 'Das letzte Mal entfernen')).toBeVisible();
	});

	test('in German, the button says “Hab ich gemixt”', async ({ page }) => {
		await page.goto('/de/cocktail/margarita');

		await expect(getMadeButton(page, 'Hab ich gemixt')).toBeVisible();
	});

	test('in German, the line says it the German way', async ({ page }) => {
		await page.clock.setFixedTime(NOV_10);
		await page.goto('/de/cocktail/margarita');

		await pressMade(page, 'Hab ich gemixt');

		await expect(page.getByText(/gemixt, zuletzt am /)).toHaveText(
			'Einmal gemixt, zuletzt am 10. Nov. 2026',
		);
	});
});

/* On a cocktail's page, I made it is the filled button when your shelf makes the
   drink, and stays an outline when something is missing, so the Add to your
   shelf buttons are what stands out then. */
test.describe('how much I made it stands out', () => {
	/** The fill the app's main buttons have in the current theme. */
	function readPrimaryFill(page: Page) {
		return page.evaluate(() => {
			const probe = document.body.appendChild(document.createElement('div'));
			probe.style.backgroundColor = 'var(--primary)';
			const fill = getComputedStyle(probe).backgroundColor;
			probe.remove();

			return fill;
		});
	}

	test('with everything on the shelf, it is the filled button', async ({ page }) => {
		await stockShelf(page, WELL_STOCKED);
		await page.goto('/cocktail/negroni');
		await expect(getMadeButton(page)).toBeVisible();

		await expect(getMadeButton(page)).toHaveCSS('background-color', await readPrimaryFill(page));
	});

	test('with an ingredient missing, it is not filled', async ({ page }) => {
		await stockShelf(
			page,
			WELL_STOCKED.filter((id) => id !== 'campari'),
		);

		await page.goto('/cocktail/negroni');
		await expect(getMadeButton(page)).toBeVisible();

		await expect(getMadeButton(page)).not.toHaveCSS(
			'background-color',
			await readPrimaryFill(page),
		);
	});
});

test.describe('Not made in a while', () => {
	test.beforeEach(async ({ page }) => {
		await stockShelf(page, WELL_STOCKED);
	});

	test('lists a cocktail you can mix and last made 30 days ago', async ({ page }) => {
		await makeOn(page, 'gimlet', NOV_10);

		await openHome(page);

		await expect(getNotMadeNames(page)).toHaveText(['Gimlet']);
	});

	test('leaves out one you made 29 days ago', async ({ page }) => {
		await makeOn(page, 'gimlet', NOV_10);
		await makeOn(page, 'negroni', NOV_11);

		await openHome(page);

		await expect(getNotMadeNames(page)).toHaveText(['Gimlet']);
	});

	test('goes by the last time you made it', async ({ page }) => {
		await makeOn(page, 'gimlet', NOV_1);
		await makeOn(page, 'gimlet', NOV_20);
		await makeOn(page, 'negroni', NOV_10);

		await openHome(page);

		await expect(getNotMadeNames(page)).toHaveText(['Negroni']);
	});

	test('lists a cocktail you dislike in its place', async ({ page }) => {
		// Made longest ago, Negroni comes first.
		await makeOn(page, 'gimlet', NOV_5);
		await makeOn(page, 'negroni', NOV_1);

		await stockRatings(page, {
			negroni: 'dislike',
		});

		await openHome(page);

		await expect(getNotMadeNames(page)).toHaveText(['Negroni', 'Gimlet']);
	});

	test('lists the one you made longest ago first', async ({ page }) => {
		await page.setViewportSize(WIDE);
		await makeOn(page, 'gimlet', NOV_5);
		await makeOn(page, 'negroni', NOV_1);
		await makeOn(page, 'martini', NOV_8);

		await openHome(page);

		await expect(getNotMadeNames(page)).toHaveText(['Negroni', 'Gimlet', 'Martini']);
	});

	test('each one says when you last made it', async ({ page }) => {
		await makeOn(page, 'gimlet', NOV_10);

		await openHome(page);

		await expect(
			getNotMade(page)
				.getByRole('listitem')
				.filter({
					has: page.getByRole('link', {
						name: 'Gimlet',
						exact: true,
					}),
				}),
		).toContainText('Nov 10, 2026');
	});

	test('comes right after Ready now', async ({ page }) => {
		await makeOn(page, 'gimlet', NOV_10);

		await openHome(page);

		await expect(
			page
				.getByRole('heading', {
					level: 2,
				})
				.nth(1),
		).toHaveText(/^Not made in a while\b/);
	});

	test.describe('lists five at most', () => {
		test.beforeEach(async ({ page }) => {
			for (const cocktailId of [
				'boulevardier',
				'cardinale',
				'daiquiri',
				'gibson',
				'gimlet',
				'martini',
			]) {
				await makeOn(page, cocktailId, NOV_10);
			}
		});

		test('of five on a wide window', async ({ page }) => {
			await page.setViewportSize(WIDE);

			await openHome(page);

			await expect(getNotMadeNames(page)).toHaveCount(5);
		});

		test('of five on a phone', async ({ page }) => {
			await page.setViewportSize(PHONE);

			await openHome(page);

			await expect(getNotMadeNames(page)).toHaveCount(5);
		});
	});

	test('with nothing made 30 days ago, is not there', async ({ page }) => {
		await makeOn(page, 'gimlet', DEC_1);

		await openHome(page);
		await expect(getList(page, /^Ready now\b/)).toBeVisible();

		await expect(getNotMade(page)).toHaveCount(0);
	});

	test('goes aside while you search', async ({ page }) => {
		await makeOn(page, 'gimlet', NOV_10);
		await openHome(page);
		await expect(getNotMadeNames(page)).toHaveText(['Gimlet']);

		await getSearchBox(page).fill('zombie');
		await expect(getCard(page, 'Zombie')).toBeVisible();

		await expect(getNotMade(page)).toHaveCount(0);
	});

	test('in German, is called “Lange nicht gemixt”', async ({ page }) => {
		await makeOn(page, 'gimlet', NOV_10);
		await page.clock.setFixedTime(DEC_10);

		await page.goto('/de');

		await expect(getList(page, /^Lange nicht gemixt\b/)).toBeVisible();
	});
});

test.describe('Most made', () => {
	test.beforeEach(async ({ page }) => {
		await stockShelf(page, WELL_STOCKED);
	});

	test('lists the cocktails you made most, with how often', async ({ page }) => {
		await makeOn(page, 'negroni', NOV_10);
		await makeOn(page, 'gimlet', NOV_10, 3);

		await openHome(page);

		await expect(getMostMade(page).getByRole('listitem')).toHaveText([
			/^Gimlet\s*3$/,
			/^Negroni\s*1$/,
		]);
	});

	test('keeps the five you made most', async ({ page }) => {
		for (const cocktailId of [
			'boulevardier',
			'cardinale',
			'daiquiri',
			'gibson',
			'gimlet',
			'negroni',
		]) {
			await makeOn(page, cocktailId, NOV_10);
		}

		await openHome(page);

		await expect(getMostMade(page).getByRole('listitem')).toHaveCount(5);
	});

	test('breaks a tie for the one you made last', async ({ page }) => {
		await makeOn(page, 'gimlet', NOV_10);
		await makeOn(page, 'negroni', NOV_12);

		await openHome(page);

		await expect(getMostMade(page).getByRole('listitem')).toHaveText([
			/^Negroni\s*1$/,
			/^Gimlet\s*1$/,
		]);
	});

	test('counts a cocktail you dislike', async ({ page }) => {
		await makeOn(page, 'gimlet', NOV_10, 2);
		await makeOn(page, 'negroni', NOV_10);

		await stockRatings(page, {
			gimlet: 'dislike',
		});

		await openHome(page);

		await expect(getMostMade(page).getByRole('listitem')).toHaveText([
			/^Gimlet\s*2$/,
			/^Negroni\s*1$/,
		]);
	});

	test('opens a cocktail from it', async ({ page }) => {
		await makeOn(page, 'gimlet', NOV_10);
		await openHome(page);

		await getMostMade(page)
			.getByRole('link', {
				name: 'Gimlet',
				exact: true,
			})
			.click();

		await expect(
			page.getByRole('heading', {
				level: 1,
			}),
		).toHaveText('Gimlet');
	});

	test('with nothing made, says how to fill it', async ({ page }) => {
		await openHome(page);

		await expect(getMostMade(page)).toContainText(
			'Press “I made it” on a cocktail’s page to count it here.',
		);
	});

	test('in German, is called “Am häufigsten gemixt”', async ({ page }) => {
		await page.goto('/de');

		await expect(getMostMade(page, /^Deine Bar in Zahlen$/, 'Am häufigsten gemixt')).toBeVisible();
	});
});

// Negroni needs Campari; Gimlet does not. Both made 30+ days ago, on different days, so Most made has one order.
test.describe('a cocktail you cannot mix now', () => {
	test.beforeEach(async ({ page }) => {
		await stockShelf(
			page,
			WELL_STOCKED.filter((id) => id !== 'campari'),
		);

		await makeOn(page, 'gimlet', NOV_8);
		await makeOn(page, 'negroni', NOV_10);
	});

	test('is not listed as not made in a while', async ({ page }) => {
		await openHome(page);

		await expect(getNotMadeNames(page)).toHaveText(['Gimlet']);
	});

	test('still counts among the most made', async ({ page }) => {
		await openHome(page);

		await expect(getMostMade(page).getByRole('listitem')).toHaveText([
			/^Negroni\s*1$/,
			/^Gimlet\s*1$/,
		]);
	});
});

test.describe('your bar file', () => {
	test('brings what you made to another browser', async ({ page, browser }) => {
		await stockShelf(page, []);
		await makeOn(page, 'gimlet', NOV_10);
		const file = await exportBar(page);
		const other = await openOtherBrowser(browser);
		await openShelf(other);
		await importBar(other, file);
		await expect.poll(() => readSavedMadeLog(other)).toHaveLength(1);

		await other.goto('/cocktail/gimlet');

		await expect(getMadeLine(other)).toHaveText('Made once, last on Nov 10, 2026');
	});

	test('replaces what the other browser had made', async ({ page, browser }) => {
		await openShelf(page);
		const file = await exportBar(page);
		const other = await openOtherBrowser(browser);
		await stockShelf(other, []);
		await makeOn(other, 'negroni', NOV_10);

		// On Negroni's page, so the line shows the bar in memory, not one read back.
		await importBar(other, file);

		await expect(getMadeLine(other)).toHaveCount(0);
	});

	const VERSION_4_FILE = jsonFile({
		app: 'backbar',
		version: 4,
		shelf: ['gin'],
		ratings: [],
		cocktails: [],
		notes: [],
		party: [],
	});

	test('a version 4 file still ticks its bottles', async ({ page }) => {
		await openShelf(page);

		await importBar(page, VERSION_4_FILE);

		await expect(bottle(page, /^Gin\b/)).toBeChecked();
	});

	test('a version 4 file empties what you made', async ({ page }) => {
		await stockShelf(page, []);
		await makeOn(page, 'negroni', NOV_10);

		await importBar(page, VERSION_4_FILE);

		await expect(getMadeLine(page)).toHaveCount(0);
	});

	test('a file without its log is refused', async ({ page }) => {
		await openShelf(page);

		const exported = JSON.parse((await exportBar(page)).buffer.toString()) as Record<
			string,
			unknown
		>;

		delete exported.made;

		await importBar(page, jsonFile(exported));

		await expect(page.getByText(REFUSED)).toBeVisible();
	});
});

test.describe('in a browser that cannot save', () => {
	test('what you made lasts the visit', async ({ page }) => {
		await refuseStorage(page);
		await page.clock.setFixedTime(NOV_10);
		await page.goto('/cocktail/margarita');
		await pressMade(page);
		await openSimilar(page, 'Batanga');

		await expect(
			page.getByRole('heading', {
				level: 1,
				name: 'Batanga',
				exact: true,
			}),
		).toBeVisible();

		await page.goBack();

		await expect(getMadeLine(page)).toHaveText('Made once, last on Nov 10, 2026');
	});
});
