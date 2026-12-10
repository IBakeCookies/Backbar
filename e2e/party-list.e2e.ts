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
import { getList, PHOTO_HOST } from '#e2e/cocktail-page.ts';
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

/* Under the picks, /party shows what the party needs. Missing bottles lists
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

/** An ingredient's rows in Amounts; German pages pass their own section. */
function getAmountRows(page: Page, ingredient: string, amounts = getAmounts(page)) {
	return amounts.getByRole('listitem').filter({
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

		await expect(getAmounts(page).getByRole('listitem')).toHaveText([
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

		await expect(getAmounts(page).getByRole('listitem')).toHaveText([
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

		await expect(getAmounts(page, /^Mengen$/).getByRole('listitem')).toHaveText([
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
