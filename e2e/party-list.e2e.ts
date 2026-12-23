/* A user planning a party puts cocktails on a party list with "Add to party"
   on each cocktail's page, and finds them on /party, a fourth nav item. Each
   pick has its own servings, set with − and + from one, and a Remove button.
   The list is saved in their browser and travels in the bar backup file; in a
   browser that cannot save, it lasts the visit. */

import { expect, test, type Page } from '@playwright/test';
import {
	readSavedParty,
	readSavedShelf,
	refuseStorage,
	stockRatings,
	stockShelf,
} from '#e2e/browser-storage.ts';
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
	getRatingMark,
	getReadyNames,
	PHONE,
	PHOTO_HOST,
	READY_GIMLET,
	WELL_STOCKED,
	WIDE,
} from '#e2e/cocktail-page.ts';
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

/** Shown once the bar has loaded and the list is empty, in either language. */
function getEmptyNote(page: Page) {
	return page.getByText(/^(Nothing on your party list yet\.|Noch nichts auf deiner Partyliste\.)$/);
}

function getBrowseLink(page: Page) {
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

		await expect(getEmptyNote(page)).toBeVisible();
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

		await expect(getBrowseLink(page)).toHaveAttribute('href', '/cocktails');
	});

	test.describe('before your bar has loaded', () => {
		// The page as the server paints it, before IndexedDB is read.
		test.use({
			javaScriptEnabled: false,
		});

		test('it does not say the list is empty', async ({ page }) => {
			await page.goto('/party');
			await expect(getHeading(page, 'Party list')).toBeVisible();

			await expect(getEmptyNote(page)).toHaveCount(0);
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

		await expect(getEmptyNote(other)).toBeVisible();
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

		await expect(getEmptyNote(page)).toBeVisible();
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

/* Beside the picks, /party shows what the party needs. Missing bottles lists
   each bottle any pick lacks, once, with the picks that need it and an Add with
   Undo. Amounts lists each ingredient's total for the picks' servings, so
   raising a pick's servings raises its totals. */

// Everything Poppa's Pride and Whiskey Sour need but Lemon and Lemon juice.
const ALL_BUT_LEMON = ['bourbon-whiskey', 'ginger-syrup', 'mint', 'club-soda', 'simple-syrup'];

function getMissing(page: Page, title = /^Missing bottles$/) {
	return getList(page, title);
}

function getAmounts(page: Page, title = /^Amounts$/) {
	return getList(page, title);
}

function getAddButton(page: Page, bottle: string) {
	return getMissing(page).getByRole('button', {
		name: `Add ${bottle} to your shelf`,
		exact: true,
	});
}

async function addMissing(page: Page, bottle: string) {
	// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
	await expect(getAddButton(page, bottle)).toBeVisible();
	await getAddButton(page, bottle).click();
}

function getAllThere(page: Page) {
	return getMissing(page).getByText('You have every bottle these cocktails need.', {
		exact: true,
	});
}

/** An ingredient's rows in the Amounts table; German pages pass their own section. */
function getAmountRows(page: Page, ingredient: string, amounts = getAmounts(page)) {
	return amounts.getByRole('row').filter({
		has: page.getByText(ingredient, {
			exact: true,
		}),
	});
}

/** Raises a pick's servings on /party; German pages pass their own names. */
async function addServings(page: Page, count: number, group: string, name = 'More servings') {
	const button = page
		.getByRole('group', {
			name: group,
			exact: true,
		})
		.getByRole('button', {
			name,
			exact: true,
		});

	await expect(button).toBeVisible();

	for (let index = 0; index < count; index++) {
		await button.click();
	}
}

test.describe('missing bottles', () => {
	test('lists each bottle your picks lack, the one most picks need first', async ({ page }) => {
		// Both need Lime juice and Simple Syrup; only Gimlet Gin, only Daiquiri Light Rum.
		await pick(page, 'gimlet');
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await expect(getMissing(page).getByRole('button')).toHaveText([
			'Lime juice',
			'Simple Syrup',
			'Gin',
			'Light Rum',
		]);
	});

	test('names the picks that need each bottle', async ({ page }) => {
		await pick(page, 'gimlet');
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await expect(
			getMissing(page)
				.getByRole('listitem')
				.filter({
					// Unscoped: `filter({ has })` resolves it inside each row.
					has: page.getByRole('button', {
						name: 'Add Lime juice to your shelf',
						exact: true,
					}),
				}),
		).toContainText('For Daiquiri, Gimlet');
	});

	test('never lists Water', async ({ page }) => {
		// Hot Toddy: Bourbon Whiskey, Honey Syrup, Water.
		await pick(page, 'hot-toddy');
		await page.goto('/party');

		await expect(getMissing(page).getByRole('button')).toHaveText([
			'Bourbon Whiskey',
			'Honey Syrup',
		]);
	});

	test('a cocktail you dislike still counts', async ({ page }) => {
		// stockShelf creates the database the ratings go in.
		await stockShelf(page, []);

		await stockRatings(page, {
			gimlet: 'dislike',
		});

		await pick(page, 'gimlet');
		await page.goto('/party');

		await expect(getMissing(page).getByRole('button')).toHaveText([
			'Gin',
			'Lime juice',
			'Simple Syrup',
		]);
	});

	test('Add puts the bottle on your shelf', async ({ page }) => {
		await stockShelf(page, ['gin', 'light-rum', 'simple-syrup']);
		await pick(page, 'gimlet');
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await addMissing(page, 'Lime juice');

		await expect.poll(() => readSavedShelf(page)).toContain('lime-juice');
	});

	test('one Add clears every row the bottle fills', async ({ page }) => {
		// Poppa's Pride lacks Lemon, Whiskey Sour Lemon juice; Lemon makes Lemon juice.
		await stockShelf(page, ALL_BUT_LEMON);
		await pick(page, 'poppas-pride');
		await pick(page, 'whiskey-sour');
		await page.goto('/party');

		await addMissing(page, 'Lemon');

		await expect(getAllThere(page)).toBeVisible();
	});

	test('Undo brings back every row the Add cleared', async ({ page }) => {
		await stockShelf(page, ALL_BUT_LEMON);
		await pick(page, 'poppas-pride');
		await pick(page, 'whiskey-sour');
		await page.goto('/party');
		await addMissing(page, 'Lemon');

		await page
			.getByRole('button', {
				name: 'Undo',
			})
			.click();

		await expect(getMissing(page).getByRole('button')).toHaveText(['Lemon', 'Lemon juice']);
	});

	test('with every bottle on your shelf, says you have them all', async ({ page }) => {
		await stockShelf(page, ['gin', 'lime-juice', 'simple-syrup']);
		await pick(page, 'gimlet');
		await page.goto('/party');

		await expect(getAllThere(page)).toBeVisible();
	});
});

test.describe('amounts', () => {
	test('lists every ingredient of your picks in name order', async ({ page }) => {
		await pick(page, 'gimlet');
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await expect(getAmounts(page).getByRole('rowheader')).toHaveText([
			/^Gin/,
			/^Light Rum/,
			/^Lime juice/,
			/^Simple Syrup/,
		]);
	});

	test('still lists them all when nothing is missing', async ({ page }) => {
		await stockShelf(page, ['gin', 'lime-juice', 'simple-syrup']);
		await pick(page, 'gimlet');
		await page.goto('/party');

		await expect(getAmounts(page).getByRole('rowheader')).toHaveText([
			/^Gin/,
			/^Lime juice/,
			/^Simple Syrup/,
		]);
	});

	test('adds an ingredient up across your picks', async ({ page }) => {
		// Lime juice: 15 ml in Gimlet, 22.5 ml in Daiquiri.
		await pick(page, 'gimlet');
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await expect(
			getAmountRows(page, 'Lime juice').getByText('37.5 ml', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('multiplies a pick by its servings', async ({ page }) => {
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await addServings(page, 2, 'Servings of Daiquiri');

		await expect(
			getAmountRows(page, 'Lime juice').getByText('67.5 ml', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('a total of plain amounts is one number', async ({ page }) => {
		// Gin: 60 ml in Gimlet, 60 ml in Gin & Tonic.
		await pick(page, 'gimlet');
		await pick(page, 'gin-tonic');
		await page.goto('/party');

		await expect(
			getAmountRows(page, 'Gin').getByText('120 ml', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('a total is a range when one of its amounts is', async ({ page }) => {
		// Light Rum: 45–60 ml in Mojito, 60 ml in Daiquiri.
		await pick(page, 'mojito');
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await expect(
			getAmountRows(page, 'Light Rum').getByText('105–120 ml', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('a top-up reads Top up, in one row', async ({ page }) => {
		// Mojito and Baltimore Southside both top up with Club soda.
		await pick(page, 'mojito');
		await pick(page, 'baltimore-southside');
		await page.goto('/party');

		await expect(
			getAmountRows(page, 'Club soda').getByText('Top up', {
				exact: true,
			}),
		).toHaveCount(1);
	});

	test('an optional ingredient counts, marked optional', async ({ page }) => {
		// Martini: Orange bitters, optional.
		await pick(page, 'martini');
		await page.goto('/party');

		await expect(
			getAmountRows(page, 'Orange bitters').getByText('optional', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('an optional ingredient is totalled apart from the same one that is not', async ({
		page,
	}) => {
		// Orange bitters: 2 dashes, optional, in Martini; 2 dashes in Boothby.
		await pick(page, 'martini');
		await pick(page, 'boothby');
		await page.goto('/party');

		await expect(getAmountRows(page, 'Orange bitters')).toHaveCount(2);
	});

	test('each unit of an ingredient has its own row', async ({ page }) => {
		// Lemon: 2 wedges in Poppa's Pride, 4 slices in Pimm's Cup.
		await pick(page, 'poppas-pride');
		await pick(page, 'pimms-cup');
		await page.goto('/party');

		await expect(getAmountRows(page, 'Lemon')).toHaveCount(2);
	});

	test('a recipe that names an ingredient twice gives it one total', async ({ page }) => {
		// Belleville: Sweet Vermouth 7.5 ml, twice.
		await pick(page, 'belleville');
		await page.goto('/party');

		await expect(
			getAmountRows(page, 'Sweet Vermouth').getByText('15 ml', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('lists Water', async ({ page }) => {
		await pick(page, 'hot-toddy');
		await page.goto('/party');

		await expect(
			getAmountRows(page, 'Water').getByText('120 ml', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('in German, lists by the German names', async ({ page }) => {
		// Light Rum reads Weißer Rum, after Limettensaft.
		await pick(page, 'gimlet');
		await pick(page, 'daiquiri');
		await page.goto('/de/party');

		await expect(getAmounts(page, /^Mengen$/).getByRole('rowheader')).toHaveText([
			/^Gin/,
			/^Limettensaft/,
			/^Weißer Rum/,
			/^Zuckersirup/,
		]);
	});

	test('in German, a total has a decimal comma', async ({ page }) => {
		await pick(page, 'daiquiri');
		await page.goto('/de/party');

		await addServings(page, 2, 'Portionen von Daiquiri', 'Mehr Portionen');

		await expect(
			getAmountRows(page, 'Limettensaft', getAmounts(page, /^Mengen$/)).getByText('67,5 ml', {
				exact: true,
			}),
		).toBeVisible();
	});
});

/* The party list tells a host what they are making and what to buy at a glance:
   a summary under the title, Ready or Needs on each pick with its glass,
   strength, method and bottles, how much of each missing bottle, a Shelf column
   in Amounts, Missing bottles and Amounts beside the picks on a desktop, a Prep
   card, and Print list. Espresso Martini's espresso reads in shots. */

function getPick(page: Page, cocktail: string) {
	return getPicks(page).filter({
		// Unscoped: `filter({ has })` resolves it inside each row.
		has: page.getByRole('link', {
			name: cocktail,
			exact: true,
		}),
	});
}

function getMissingRow(page: Page, bottle: string) {
	return getMissing(page)
		.getByRole('listitem')
		.filter({
			has: page.getByRole('button', {
				name: `Add ${bottle} to your shelf`,
				exact: true,
			}),
		});
}

function getPrep(page: Page) {
	return getList(page, /^Prep$/);
}

function getPrepList(page: Page, name: 'Glasses' | 'Method' | 'Garnish') {
	return getPrep(page)
		.getByRole('list', {
			name,
			exact: true,
		})
		.getByRole('listitem');
}

function getPrintButton(page: Page) {
	return page.getByRole('button', {
		name: 'Print list',
		exact: true,
	});
}

/** The distance from the bottom right of the picks to the top left of Missing bottles. */
async function getMissingOffset(page: Page) {
	const picks = await page
		.getByRole('list', {
			name: 'Party list',
		})
		.boundingBox();

	const missing = await getMissing(page).boundingBox();

	return {
		right: (missing?.x ?? Number.NaN) - (picks?.x ?? Number.NaN) - (picks?.width ?? Number.NaN),
		below: (missing?.y ?? Number.NaN) - (picks?.y ?? Number.NaN) - (picks?.height ?? Number.NaN),
	};
}

test.describe('the summary', () => {
	test('says how many cocktails, drinks and bottles to buy', async ({ page }) => {
		// Daiquiri is ready; Margarita lacks only Tequila Blanco.
		await stockShelf(page, ['light-rum', 'lime-juice', 'simple-syrup', 'triple-sec']);
		await pick(page, 'daiquiri');
		await pick(page, 'margarita');
		await page.goto('/party');

		await addServings(page, 1, 'Servings of Daiquiri');

		await expect(
			page.getByText('2 cocktails · 3 drinks · 1 bottle to buy', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('with every bottle on your shelf, leaves out bottles to buy', async ({ page }) => {
		await stockShelf(page, ['light-rum', 'lime-juice', 'simple-syrup']);
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await expect(
			page.getByText('1 cocktail · 1 drink', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('in German, counts Cocktails, Drinks and Flaschen', async ({ page }) => {
		// Nothing on the shelf: Gin, Light Rum, Lime juice and Simple Syrup to buy.
		await pick(page, 'daiquiri');
		await pick(page, 'gimlet');
		await page.goto('/de/party');

		await expect(
			page.getByText('2 Cocktails · 2 Drinks · 4 Flaschen zu kaufen', {
				exact: true,
			}),
		).toBeVisible();
	});
});

test.describe('each pick', () => {
	test('says Ready when your shelf makes it', async ({ page }) => {
		await stockShelf(page, ['light-rum', 'lime-juice', 'simple-syrup']);
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await expect(
			getPick(page, 'Daiquiri').getByText('Ready', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('marks it Liked when you like it', async ({ page }) => {
		// stockShelf creates the database the ratings go in.
		await stockShelf(page, ['light-rum', 'lime-juice', 'simple-syrup']);

		await stockRatings(page, {
			daiquiri: 'like',
		});

		await pick(page, 'daiquiri');
		await page.goto('/party');

		await expect(getRatingMark(getPick(page, 'Daiquiri'), 'Liked')).toBeVisible();
	});

	test('marks it Disliked when you dislike it', async ({ page }) => {
		// stockShelf creates the database the ratings go in.
		await stockShelf(page, []);

		await stockRatings(page, {
			daiquiri: 'dislike',
		});

		await pick(page, 'daiquiri');
		await page.goto('/party');

		await expect(getRatingMark(getPick(page, 'Daiquiri'), 'Disliked')).toBeVisible();
	});

	test('names the bottles it needs, in recipe order', async ({ page }) => {
		// Nothing on the shelf; name order would put Lime juice first.
		await pick(page, 'margarita');
		await page.goto('/party');

		await expect(
			getPick(page, 'Margarita').getByText('Needs Tequila Blanco, Triple Sec, Lime juice', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('shows its glass, strength and method', async ({ page }) => {
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await expect(
			getPick(page, 'Daiquiri').getByText('Coupe · 18% · Shake', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('lists the bottles it needs, leaving out optional ones', async ({ page }) => {
		// Margarita: Agave Syrup is optional.
		await pick(page, 'margarita');
		await page.goto('/party');

		await expect(
			getPick(page, 'Margarita').getByText('Tequila Blanco · Triple Sec · Lime juice', {
				exact: true,
			}),
		).toBeVisible();
	});
});

test.describe('a missing bottle', () => {
	test('says how much of a bottle your picks need', async ({ page }) => {
		// Margarita: 60 ml of Tequila Blanco a serving.
		await pick(page, 'margarita');
		await page.goto('/party');

		await addServings(page, 1, 'Servings of Margarita');

		await expect(
			getMissingRow(page, 'Tequila Blanco').getByText('120 ml', {
				exact: true,
			}),
		).toBeVisible();
	});
});

test.describe('the Shelf column of amounts', () => {
	test('says On your shelf for a bottle you have', async ({ page }) => {
		await stockShelf(page, ['triple-sec']);
		await pick(page, 'margarita');
		await page.goto('/party');

		await expect(
			getAmountRows(page, 'Triple Sec').getByText('On your shelf', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('says Buy for a bottle your picks lack', async ({ page }) => {
		await stockShelf(page, ['triple-sec']);
		await pick(page, 'margarita');
		await page.goto('/party');

		await expect(
			getAmountRows(page, 'Tequila Blanco').getByText('Buy', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('says Not on your shelf for an optional ingredient you lack', async ({ page }) => {
		await stockShelf(page, ['triple-sec']);
		await pick(page, 'margarita');
		await page.goto('/party');

		await expect(
			getAmountRows(page, 'Agave Syrup').getByText('Not on your shelf', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('says On your shelf for an optional ingredient you have', async ({ page }) => {
		await stockShelf(page, ['triple-sec', 'agave-syrup']);
		await pick(page, 'margarita');
		await page.goto('/party');

		await expect(
			getAmountRows(page, 'Agave Syrup').getByText('On your shelf', {
				exact: true,
			}),
		).toBeVisible();
	});
});

test.describe('the layout', () => {
	test('on a desktop, Missing bottles sit beside your picks', async ({ page }) => {
		await pick(page, 'daiquiri');
		await page.goto('/party');
		await expect(getMissing(page)).toBeVisible();

		await expect.poll(async () => (await getMissingOffset(page)).right).toBeGreaterThanOrEqual(0);
	});

	test.describe('on a phone', () => {
		test.use({
			viewport: {
				width: 390,
				height: 844,
			},
		});

		test('Missing bottles come after your picks', async ({ page }) => {
			await pick(page, 'daiquiri');
			await page.goto('/party');
			await expect(getMissing(page)).toBeVisible();

			await expect.poll(async () => (await getMissingOffset(page)).below).toBeGreaterThanOrEqual(0);
		});
	});

	test.describe('on a 320 px phone in German', () => {
		test.use({
			viewport: {
				width: 320,
				height: 700,
			},
		});

		test('the page does not scroll sideways', async ({ page }) => {
			// Margarita gives all three Shelf words: In deiner Bar, Kaufen, Nicht in deiner Bar.
			await stockShelf(page, ['triple-sec']);
			await pick(page, 'margarita');
			await page.goto('/de/party');
			await expect(getAmounts(page, /^Mengen$/)).toBeVisible();

			expect(
				await page.evaluate(
					() => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
				),
			).toBe(true);
		});
	});
});

test.describe('prep', () => {
	test('counts the glasses your picks need, most first', async ({ page }) => {
		// Negroni: Lowball; Daiquiri: Coupe.
		await pick(page, 'negroni');
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await addServings(page, 1, 'Servings of Negroni');

		await expect(getPrepList(page, 'Glasses')).toHaveText(['Lowball 2', 'Coupe 1']);
	});

	test('counts how many to build and how many to shake, most first', async ({ page }) => {
		// Negroni: Build; Daiquiri: Shake, which name order would put last.
		await pick(page, 'negroni');
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await addServings(page, 1, 'Servings of Daiquiri');

		await expect(getPrepList(page, 'Method')).toHaveText(['Shake 2', 'Build 1']);
	});

	test('lists a pick’s garnish with its servings', async ({ page }) => {
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await addServings(page, 1, 'Servings of Daiquiri');

		await expect(getPrepList(page, 'Garnish')).toHaveText(['Daiquiri ×2 · Lime wedge']);
	});

	test('leaves out a pick without a garnish', async ({ page }) => {
		// Espresso Martini has no garnish.
		await pick(page, 'espresso-martini');
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await expect(getPrepList(page, 'Garnish')).toHaveText(['Daiquiri ×1 · Lime wedge']);
	});
});

test.describe('printing', () => {
	test('Print list opens the print dialog', async ({ page }) => {
		await pick(page, 'daiquiri');
		await page.goto('/party');
		await expect(getPrintButton(page)).toBeVisible();

		await page.evaluate(() => {
			window.print = () => {
				document.body.dataset.printed = 'true';
			};
		});

		await getPrintButton(page).click();

		await expect(page.locator('body')).toHaveAttribute('data-printed', 'true');
	});

	test('leaves out your picks', async ({ page }) => {
		await pick(page, 'daiquiri');
		await page.goto('/party');
		await expect(getPicks(page)).toHaveCount(1);

		await page.emulateMedia({
			media: 'print',
		});

		await expect(
			page.getByRole('list', {
				name: 'Party list',
			}),
		).toBeHidden();
	});

	test('leaves out the nav', async ({ page }) => {
		await pick(page, 'daiquiri');
		await page.goto('/party');
		await expect(getNavLink(page, 'Party')).toBeVisible();

		await page.emulateMedia({
			media: 'print',
		});

		await expect(
			page.getByRole('navigation', {
				name: 'Main',
			}),
		).toBeHidden();
	});

	test('leaves out Prep', async ({ page }) => {
		await pick(page, 'daiquiri');
		await page.goto('/party');
		// Shown on screen, so hidden below means printing hid it.
		await expect(getPrep(page)).toBeVisible();

		await page.emulateMedia({
			media: 'print',
		});

		await expect(getPrep(page)).toBeHidden();
	});

	test('keeps Missing bottles', async ({ page }) => {
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await page.emulateMedia({
			media: 'print',
		});

		await expect(getMissing(page)).toBeVisible();
	});

	test('keeps Amounts', async ({ page }) => {
		await pick(page, 'daiquiri');
		await page.goto('/party');

		await page.emulateMedia({
			media: 'print',
		});

		await expect(getAmounts(page)).toBeVisible();
	});
});

/* A host serving a stirred or built drink to two or more sees on /party how to
   bottle it before the party: how much of each ingredient and how much water to
   pour together, whether the bottle goes in the freezer or the fridge, and how
   much to pour per glass. */

function getBatches(page: Page, title = /^Batch ahead$/) {
	return getList(page, title);
}

/** One drink's batch, by its name and servings: "Adonis ×2". */
function getBatch(page: Page, name: string, batches = getBatches(page)) {
	return getCard(page, name, batches);
}

test.describe('batch ahead', () => {
	test('serving a drink to two or more says how to bottle it', async ({ page }) => {
		// Daiquiri has juice, so it never gets a batch.
		await pick(page, 'old-fashioned');
		await pick(page, 'daiquiri');
		await page.goto('/party');
		await addServings(page, 1, 'Servings of Daiquiri');

		await expect(getServings(page, 'Daiquiri')).toHaveText('2 servings');
		await expect(getBatches(page)).toBeHidden();

		await addServings(page, 1, 'Servings of Old Fashioned');

		await expect(getBatches(page)).toBeVisible();
		await expect.soft(getBatches(page).getByRole('article')).toHaveCount(1);
		const batch = getBatch(page, 'Old Fashioned ×2');

		await expect
			.soft(batch.getByRole('listitem'))
			.toHaveText([
				'120 ml Bourbon Whiskey',
				'2 barspoons Simple Syrup',
				'4 dashes Angostura aromatic bitters',
				'2 dashes Orange bitters optional',
				'13 ml Water',
			]);

		await expect.soft(batch.getByText('Makes 145 ml. Keep it in the freezer.')).toBeVisible();
		await expect.soft(batch.getByText('Pour 72 ml a glass, over ice.')).toBeVisible();
		await expect.soft(getBatches(page).getByText(/thaws on the counter/)).toBeVisible();

		await getServingsButton(page, 'Old Fashioned', 'More servings').click();
		await expect.soft(getBatch(page, 'Old Fashioned ×3').getByText('20 ml Water')).toBeVisible();

		await getServingsButton(page, 'Old Fashioned', 'Fewer servings').click();
		await getServingsButton(page, 'Old Fashioned', 'Fewer servings').click();
		await expect(getBatches(page)).toBeHidden();
	});

	test('a drink too weak for the freezer goes in the fridge', async ({ page }) => {
		// With the water in, Adonis has about 14% alcohol and Sazerac about 30%.
		await pick(page, 'sazerac');
		await pick(page, 'adonis');
		await page.goto('/party');
		await addServings(page, 1, 'Servings of Sazerac');
		await addServings(page, 1, 'Servings of Adonis');

		await expect(getBatches(page)).toBeVisible();

		await expect
			.soft(
				getBatches(page).getByRole('heading', {
					level: 3,
				}),
			)
			.toHaveText(['Adonis ×2', 'Sazerac ×2']);

		const weak = getBatch(page, 'Adonis ×2');
		const strong = getBatch(page, 'Sazerac ×2');

		await expect
			.soft(weak.getByText('Makes 217 ml. Keep it in the fridge: it is too weak for the freezer.'))
			.toBeVisible();

		await expect.soft(weak.getByText('Pour 109 ml a glass, over ice.')).toBeVisible();
		await expect.soft(strong.getByText('Makes 175 ml. Keep it in the freezer.')).toBeVisible();

		await expect
			.soft(
				strong.getByText('Pour 88 ml a glass.', {
					exact: true,
				}),
			)
			.toBeVisible();

		await expect.soft(strong.getByText('4–10 dashes Peychauds Bitters')).toBeVisible();

		// The water is no shopping: Amounts leaves it out.
		await expect.soft(getAmounts(page)).toBeVisible();
		await expect.soft(getAmountRows(page, 'Water')).toHaveCount(0);

		await expect
			.soft(
				page.getByRole('heading', {
					level: 2,
				}),
			)
			.toHaveText(['Missing bottles', 'Amounts', 'Batch ahead', 'Prep']);

		await page.emulateMedia({
			media: 'print',
		});

		await expect(getBatches(page)).toBeHidden();
	});

	test.describe('on a 320 px phone in German', () => {
		test.use({
			viewport: {
				width: 320,
				height: 700,
			},
		});

		test('it is called “Vorab mixen” and fits', async ({ page }) => {
			await pick(page, 'adonis');
			await pick(page, 'old-fashioned');
			await page.goto('/de/party');
			await addServings(page, 1, 'Portionen von Adonis', 'Mehr Portionen');
			await addServings(page, 1, 'Portionen von Old Fashioned', 'Mehr Portionen');

			const batches = getBatches(page, /^Vorab mixen$/);
			await expect(batches).toBeVisible();
			const weak = getBatch(page, 'Adonis ×2', batches);
			const strong = getBatch(page, 'Old Fashioned ×2', batches);

			await expect
				.soft(weak.getByRole('listitem'))
				.toHaveText([
					'120 ml Sherry',
					'60 ml Süßer Wermut',
					'4 Spritzer Orangen-Bitters',
					'36 ml Wasser',
				]);

			await expect
				.soft(
					weak.getByText(
						'Ergibt 217 ml. Ab in den Kühlschrank, fürs Gefrierfach ist es zu schwach.',
					),
				)
				.toBeVisible();

			await expect.soft(strong.getByText('Ergibt 145 ml. Ab ins Gefrierfach.')).toBeVisible();
			await expect.soft(strong.getByText('72 ml pro Glas auf Eis einschenken.')).toBeVisible();

			expect(
				await page.evaluate(
					() => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
				),
			).toBe(true);
		});
	});
});

/* A host adds cocktails on /party itself: typing in "Add a cocktail" lists the
   cocktails whose name holds it, past those already on the list, as buttons
   under the field, and a press (Enter, for the first) puts one on at one
   serving. An empty party list also shows one row of the cocktails they can
   make now, each card with its own party button, and See all N. */

function getAddField(page: Page, label = 'Add a cocktail to the party') {
	return page.getByLabel(label, {
		exact: true,
	});
}

async function typeIntoAddField(page: Page, text: string) {
	// Fails in seconds, not on the fill's 60 s timeout, while the field is absent.
	await expect(getAddField(page)).toBeVisible();
	await getAddField(page).fill(text);
}

/** The buttons whose name matches: the suggestions, on a page with no other such button. */
function getSuggestions(page: Page, name: RegExp | string) {
	return page.getByRole('button', {
		name,
		exact: typeof name === 'string',
	});
}

/** An empty /party, past loading, so what is typed reaches the hydrated field. */
async function openEmptyParty(page: Page, shelf: string[] = [], path = '/party') {
	await stockShelf(page, shelf);
	await page.goto(path);

	await expect(getEmptyNote(page)).toBeVisible();
}

function getReadyNow(page: Page, title = /^Ready now\b/) {
	return getList(page, title);
}

/** The party button on the cocktail's Ready now card. */
function getAddToParty(page: Page, cocktail: string) {
	return getCard(page, cocktail, getReadyNow(page)).getByRole('button', {
		name: `Add to party: ${cocktail}`,
		exact: true,
	});
}

test.describe('adding a cocktail on the party page', () => {
	test('typing suggests the cocktails whose name holds it', async ({ page }) => {
		await openEmptyParty(page);

		await typeIntoAddField(page, 'mule');

		await expect(getSuggestions(page, 'Moscow Mule')).toBeVisible();
	});

	test('a suggestion you press goes on your party list', async ({ page }) => {
		await openEmptyParty(page);
		await typeIntoAddField(page, 'mule');

		await getSuggestions(page, 'Moscow Mule').click();

		await expect(getPicks(page)).toHaveText([/Moscow Mule/]);
	});

	test('Enter adds the first suggestion', async ({ page }) => {
		await openEmptyParty(page);
		// Mule in Paradise leads the suggestions; search order alone puts Moscow Mule first.
		await typeIntoAddField(page, 'mule');

		await getAddField(page).press('Enter');

		await expect(getPicks(page)).toHaveText([/Mule in Paradise/]);
	});

	test('a cocktail added there starts at one serving', async ({ page }) => {
		await openEmptyParty(page);
		await typeIntoAddField(page, 'moscow');

		await getAddField(page).press('Enter');

		await expect(getServings(page, 'Moscow Mule')).toHaveText('1 serving');
	});

	test('the field clears once a cocktail is added', async ({ page }) => {
		await openEmptyParty(page);
		await typeIntoAddField(page, 'moscow');

		await getAddField(page).press('Enter');

		await expect(getAddField(page)).toHaveValue('');
	});

	test('a cocktail added there joins your picks in name order', async ({ page }) => {
		await pick(page, 'negroni');
		await page.goto('/party');
		await expect(getPicks(page)).toHaveCount(1);
		await typeIntoAddField(page, 'moscow');

		await getAddField(page).press('Enter');

		await expect(getPicks(page)).toHaveText([/Moscow Mule/, /Negroni/]);
	});

	test('leaves out a cocktail already on your list', async ({ page }) => {
		await pick(page, 'negroni');
		await page.goto('/party');
		await expect(getPicks(page)).toHaveCount(1);
		await typeIntoAddField(page, 'negroni');
		// Shown, so the one missing below is left out, not unsuggested.
		await expect(getSuggestions(page, 'Negroni Sbagliato')).toBeVisible();

		await expect(getSuggestions(page, 'Negroni')).toHaveCount(0);
	});

	test('in German, the field reads “Cocktail zur Party hinzufügen”', async ({ page }) => {
		await openEmptyParty(page, [], '/de/party');

		await expect(getAddField(page, 'Cocktail zur Party hinzufügen')).toBeVisible();
	});

	test('printing leaves the field out', async ({ page }) => {
		await pick(page, 'daiquiri');
		await page.goto('/party');
		// Shown on screen, so hidden below means printing hid it.
		await expect(getAddField(page)).toBeVisible();

		await page.emulateMedia({
			media: 'print',
		});

		await expect(getAddField(page)).toBeHidden();
	});
});

test.describe('the cocktails the field suggests', () => {
	// On an empty shelf, /cocktails search order puts Moscow Mule first and
	// Mule in Paradise eighth of the ten names holding "mule".

	test('a name that starts with what you typed comes first', async ({ page }) => {
		await openEmptyParty(page);

		await typeIntoAddField(page, 'mule');

		await expect(getSuggestions(page, /mule/i).first()).toHaveText('Mule in Paradise');
	});

	test('the rest follow, fewest bottles away first', async ({ page }) => {
		await openEmptyParty(page);

		await typeIntoAddField(page, 'mule');

		await expect(getSuggestions(page, /mule/i)).toHaveText([
			'Mule in Paradise',
			'Moscow Mule',
			'Dead Sea Mule',
			'Marigold Mule',
			'Monte Mule Recipe',
			'Ciderhouse Mule',
		]);
	});

	test('are six at most', async ({ page }) => {
		await openEmptyParty(page);

		await typeIntoAddField(page, 'mule');

		await expect(getSuggestions(page, /mule/i)).toHaveCount(6);
	});
});

test.describe('an empty party list', () => {
	test('shows one row of the cocktails you can make', async ({ page }) => {
		await page.setViewportSize(WIDE);

		await openEmptyParty(page, WELL_STOCKED);

		await expect(getReadyNames(page)).toHaveText([
			'Boulevardier',
			'Cardinale',
			'Daiquiri',
			'Fitzgerald',
		]);
	});

	test('on a phone, shows the first of them', async ({ page }) => {
		await page.setViewportSize(PHONE);

		await openEmptyParty(page, WELL_STOCKED);

		await expect(getReadyNames(page)).toHaveText(['Boulevardier']);
	});

	test('counts every cocktail you can make', async ({ page }) => {
		await openEmptyParty(page, WELL_STOCKED);

		await expect(
			getReadyNow(page).getByRole('heading', {
				level: 2,
			}),
		).toHaveText(/^Ready now\s*15$/);
	});

	test('See all leads to the cocktails', async ({ page }) => {
		await openEmptyParty(page, WELL_STOCKED);

		const seeAll = page.getByRole('link', {
			name: 'See all 15',
		});

		// Fails in seconds, not on the click's 60 s timeout, while the link is absent.
		await expect(seeAll).toBeVisible();

		await seeAll.click();

		await expect(page).toHaveURL(/\/cocktails$/);
	});

	test('when one row holds them all, needs no See all', async ({ page }) => {
		await page.setViewportSize(WIDE);
		await openEmptyParty(page, READY_GIMLET);
		await expect(getReadyNames(page)).toHaveCount(2);

		await expect(
			page.getByRole('link', {
				name: /^See all\b/,
			}),
		).toHaveCount(0);
	});

	test('Add to party puts that cocktail on your list', async ({ page }) => {
		await openEmptyParty(page, WELL_STOCKED);
		await expect(getAddToParty(page, 'Boulevardier')).toBeVisible();

		await getAddToParty(page, 'Boulevardier').click();

		await expect(getPicks(page)).toHaveText([/Boulevardier/]);
	});

	test('a card has no Add to party button under it', async ({ page }) => {
		await openEmptyParty(page, WELL_STOCKED);
		await expect(getReadyNames(page).first()).toBeVisible();

		await expect(
			getReadyNow(page).getByText('Add to party', {
				exact: true,
			}),
		).toHaveCount(0);
	});

	test('beside Ready now, has no Browse cocktails', async ({ page }) => {
		await openEmptyParty(page, WELL_STOCKED);
		await expect(getReadyNow(page)).toBeVisible();

		await expect(getBrowseLink(page)).toHaveCount(0);
	});

	test('with nothing ready, shows no Ready now', async ({ page }) => {
		// Campari alone makes nothing.
		await openEmptyParty(page, ['campari']);

		await expect(getReadyNow(page)).toHaveCount(0);
	});

	test('in German, a card’s button reads “Zur Party hinzufügen: Boulevardier”', async ({
		page,
	}) => {
		await openEmptyParty(page, WELL_STOCKED, '/de/party');

		await expect(
			getCard(page, 'Boulevardier', getReadyNow(page, /^Jetzt mixbar\b/)).getByRole('button', {
				name: 'Zur Party hinzufügen: Boulevardier',
				exact: true,
			}),
		).toBeVisible();
	});

	test.describe('on a 320 px phone in German', () => {
		test.use({
			viewport: {
				width: 320,
				height: 700,
			},
		});

		test('the page does not scroll sideways', async ({ page }) => {
			await openEmptyParty(page, WELL_STOCKED, '/de/party');
			await expect(getReadyNow(page, /^Jetzt mixbar\b/)).toBeVisible();

			expect(
				await page.evaluate(
					() => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
				),
			).toBe(true);
		});
	});
});

/* Once a party list has a cocktail on it, Ready now stays below the plan and
   leaves out the cocktails already on the list, so adding one brings the next
   into the row; each card's own party button adds it. Browse cocktails shows
   only while nothing is ready. */

async function openStartedParty(page: Page, shelf: string[], cocktailId = 'boulevardier') {
	await stockShelf(page, shelf);
	await pick(page, cocktailId);
	await page.goto('/party');

	await expect(getPicks(page).first()).toBeVisible();
}

test.describe('a started party list', () => {
	test('still shows Ready now, without the cocktail you added', async ({ page }) => {
		await page.setViewportSize(PHONE);

		await openStartedParty(page, WELL_STOCKED);

		await expect(getReadyNames(page)).toHaveText(['Cardinale']);
	});

	test('still counts every cocktail you can make', async ({ page }) => {
		await openStartedParty(page, WELL_STOCKED);

		await expect(
			getReadyNow(page).getByRole('heading', {
				level: 2,
			}),
		).toHaveText(/^Ready now\s*15$/);
	});

	test('a card’s Add to party adds it and brings in the next', async ({ page }) => {
		await page.setViewportSize(PHONE);
		await openStartedParty(page, WELL_STOCKED);
		await expect(getAddToParty(page, 'Cardinale')).toBeVisible();

		await getAddToParty(page, 'Cardinale').click();

		await expect(getReadyNames(page)).toHaveText(['Daiquiri']);
	});

	test('shows Ready now below your plan', async ({ page }) => {
		await page.setViewportSize(WIDE);
		await openStartedParty(page, WELL_STOCKED);
		await expect(getReadyNow(page)).toBeVisible();

		const readyTop = (await getReadyNow(page).boundingBox())!.y;

		for (const region of [getAmounts(page), getPrep(page)]) {
			const box = (await region.boundingBox())!;

			expect(readyTop).toBeGreaterThanOrEqual(box.y + box.height);
		}
	});

	test('with every cocktail you can make on it, shows no Ready now', async ({ page }) => {
		// Makes Gimlet and Tom Macy's Gimlet, nothing else.
		await openStartedParty(page, READY_GIMLET, 'gimlet');
		await expect(getAddToParty(page, 'Tom Macy’s Gimlet')).toBeVisible();

		await getAddToParty(page, 'Tom Macy’s Gimlet').click();

		await expect(getReadyNow(page)).toHaveCount(0);
	});

	test('prints without Ready now', async ({ page }) => {
		await openStartedParty(page, WELL_STOCKED);
		await expect(getReadyNow(page)).toBeVisible();

		await page.emulateMedia({
			media: 'print',
		});

		await expect(getReadyNow(page)).toBeHidden();
	});
});
