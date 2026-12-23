/* A user working through the official IBA cocktails sees on Home how many of
   them they have made, and opens a page that lists them all in IBA's three
   groups: one they made is ticked and says when they last made it, any other
   says Ready or how many ingredients they lack. "I made it" on a cocktail's page
   is what ticks it. */

import { expect, test, type Page } from '@playwright/test';
import { stockMadeLog, stockShelf } from '#e2e/browser-storage.ts';
import { getList, isPageFitting, PHOTO_HOST, WELL_STOCKED } from '#e2e/cocktail-page.ts';

// Midday in Berlin, so each is the same calendar day wherever the suite runs.
const NOV_10 = '2026-11-10T12:00:00+01:00';
const DEC_3 = '2026-12-03T12:00:00+01:00';
const DEC_12 = '2026-12-12T12:00:00+01:00';

test.use({
	timezoneId: 'Europe/Berlin',
});

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

/** Home's count, inside Your bar in numbers, so a card of its own fails every test here. */
function getHomeCount(page: Page, card = /^Your bar in numbers$/, part = 'IBA cocktails') {
	return getList(page, card).getByRole('region', {
		name: part,
		exact: true,
	});
}

/** Opens the list from Home, by the link under the count. */
async function openFromHome(page: Page, count = getHomeCount(page), link = 'See the list') {
	const listLink = count.getByRole('link', {
		name: link,
		exact: true,
	});

	// Fails in seconds, not on the click's 60 s timeout, while the link is absent.
	await expect(listLink).toBeVisible();
	await listLink.click();
}

/** A group's heading, with how many of it you have made. */
function getGroupHeadings(page: Page) {
	return page.getByRole('main').getByRole('heading', {
		level: 2,
	});
}

async function readNames(page: Page, group: RegExp) {
	const names = await getList(page, group).getByRole('link').allTextContents();

	return names.map((name) => name.trim());
}

function getCocktailRow(page: Page, name: string) {
	return page
		.getByRole('main')
		.getByRole('listitem')
		.filter({
			has: page.getByRole('link', {
				name,
				exact: true,
			}),
		});
}

/** The ticks on the page; one for each cocktail made. */
function getTicks(scope: Page | ReturnType<typeof getCocktailRow>, name = 'Made') {
	return scope.getByRole('img', {
		name,
		exact: true,
	});
}

test('Home says how many IBA cocktails you have made, and opens the list of them', async ({
	page,
}) => {
	await stockShelf(page, WELL_STOCKED);

	await stockMadeLog(page, [
		['americano', DEC_3],
		// Twice, and one cocktail.
		['negroni', DEC_12],
		['negroni', NOV_10],
		// Upstream tags it New Era Drinks; IBA has moved it to Contemporary Classics.
		['lemon-drop-martini', DEC_3],
		// On IBA's list, and not tagged.
		['paloma', DEC_3],
		// Tagged, and no longer on the list; and one that never was.
		['golden-dream', DEC_3],
		['gimlet', DEC_3],
	]);

	await page.goto('/');

	await expect(getHomeCount(page)).toContainText(/4\s*of 95 made\s*4\.2%/);

	await openFromHome(page);

	await expect(page).toHaveURL(/\/iba$/);
	await expect(page).toHaveTitle('IBA cocktails — Backbar');

	await expect(
		page.getByRole('heading', {
			level: 1,
			name: 'IBA cocktails',
			exact: true,
		}),
	).toBeVisible();

	const main = page.getByRole('main');

	await expect.soft(main).toContainText(/4\s*of 95 made/);

	await expect
		.soft(main)
		.toContainText(
			'IBA’s official list has 102 cocktails. Backbar has no recipe for 7 of them yet.',
		);

	await expect
		.soft(getGroupHeadings(page))
		.toHaveText([
			/^The Unforgettables\s*2 of 34$/,
			/^Contemporary Classics\s*1 of 33$/,
			/^New Era Drinks\s*1 of 28$/,
		]);

	const unforgettables = await readNames(page, /^The Unforgettables\b/);
	const contemporary = await readNames(page, /^Contemporary Classics\b/);
	const newEra = await readNames(page, /^New Era Drinks\b/);

	expect.soft([unforgettables.length, contemporary.length, newEra.length]).toEqual([34, 33, 28]);

	expect
		.soft(unforgettables.slice(0, 5))
		.toEqual(['Alexander', 'Americano', 'Angel Face', 'Aviation', 'Between the Sheets']);

	expect
		.soft(contemporary.slice(14, 18))
		.toEqual(['Irish Coffee', 'KIR', 'Lemon drop Martini', 'Long Island Ice Tea']);

	expect.soft(newEra).toContain('Paloma');

	for (const name of ['Barracuda', 'Golden Dream', 'Yellow Bird']) {
		await expect.soft(getCocktailRow(page, name), name).toHaveCount(0);
	}

	// Made: a tick and the last day, and not what it lacks, Americano's club soda.
	await expect.soft(getTicks(page)).toHaveCount(4);
	await expect.soft(getTicks(getCocktailRow(page, 'Americano'))).toBeVisible();
	await expect.soft(getCocktailRow(page, 'Americano')).toContainText('Dec 3, 2026');
	await expect.soft(getCocktailRow(page, 'Americano')).not.toContainText('missing');
	await expect.soft(getCocktailRow(page, 'Negroni')).toContainText('Dec 12, 2026');

	// Not made: Daiquiri is ready, Aviation lacks maraschino and crème de violette.
	await expect.soft(getCocktailRow(page, 'Daiquiri')).toContainText('Ready');
	await expect.soft(getCocktailRow(page, 'Aviation')).toContainText('2 missing');
});

test('with nothing made yet, a cocktail you make from the list is ticked on it', async ({
	page,
}) => {
	await page.clock.setFixedTime(DEC_3);
	// Home hides its numbers while the shelf is empty; the list still opens at its address.
	await page.goto('/iba');

	await expect(page.getByRole('main')).toContainText(/0\s*of 95 made/);
	await expect(getTicks(page)).toHaveCount(0);

	await expect
		.soft(page.getByText('Press “I made it” on a cocktail’s page to tick it here.'))
		.toBeVisible();

	await expect.soft(getCocktailRow(page, 'Daiquiri')).toContainText('3 missing');

	await getCocktailRow(page, 'Daiquiri').getByRole('link').click();
	await expect(page).toHaveURL(/\/cocktail\/daiquiri$/);

	await page
		.getByRole('button', {
			name: 'I made it',
			exact: true,
		})
		.click();

	await expect(page.getByText('Marked Daiquiri as made')).toBeVisible();
	await page.goBack();

	await expect(getTicks(getCocktailRow(page, 'Daiquiri'))).toBeVisible();
	await expect.soft(getCocktailRow(page, 'Daiquiri')).toContainText('Dec 3, 2026');
	await expect.soft(page.getByRole('main')).toContainText(/1\s*of 95 made/);
	await expect.soft(getGroupHeadings(page).first()).toHaveText(/^The Unforgettables\s*1 of 34$/);
});

// Or every visit would open on a wrong count.
test('until your bar has loaded, the list does not say you have made none', async ({ page }) => {
	const response = await page.request.get('/iba');
	expect(response.status()).toBe(200);

	const html = await response.text();

	expect(html).toContain('IBA cocktails');
	expect(html).not.toMatch(/of \d+ made/);
});

test.describe('on a 320 px phone in German', () => {
	test.use({
		viewport: {
			width: 320,
			height: 640,
		},
	});

	test('it is called “IBA-Cocktails” and fits', async ({ page }) => {
		await stockShelf(page, WELL_STOCKED);
		await stockMadeLog(page, [['daiquiri', DEC_3]]);
		await page.goto('/de');

		const count = getHomeCount(page, /^Deine Bar in Zahlen$/, 'IBA-Cocktails');

		await expect(count).toContainText(/1\s*von 95 gemixt\s*1,1\s%/);

		await openFromHome(page, count, 'Zur Liste');

		await expect(page).toHaveURL(/\/de\/iba$/);

		await expect(
			page.getByRole('heading', {
				level: 1,
				name: 'IBA-Cocktails',
				exact: true,
			}),
		).toBeVisible();

		await expect.soft(page.getByRole('main')).toContainText(/1\s*von 95 gemixt/);

		await expect
			.soft(page.getByRole('main'))
			.toContainText(
				'Auf der offiziellen Liste der IBA stehen 102 Cocktails. Für 7 davon hat Backbar noch kein Rezept.',
			);

		await expect
			.soft(
				page.getByText(
					'Drück auf der Seite eines Cocktails „Hab ich gemixt“, um ihn hier abzuhaken.',
				),
			)
			.toBeVisible();

		await expect
			.soft(getGroupHeadings(page))
			.toHaveText([
				/^Die Unvergesslichen\s*1 von 34$/,
				/^Moderne Klassiker\s*0 von 33$/,
				/^Drinks der neuen Ära\s*0 von 28$/,
			]);

		await expect.soft(getTicks(getCocktailRow(page, 'Daiquiri'), 'Gemixt')).toBeVisible();
		await expect.soft(getCocktailRow(page, 'Daiquiri')).toContainText('3. Dez. 2026');
		await expect.soft(getCocktailRow(page, 'Negroni')).toContainText('Mixbar');
		await expect.soft(getCocktailRow(page, 'Aviation')).toContainText('2 fehlen');

		expect(await isPageFitting(page)).toBe(true);
	});
});
