/* A user opens Backbar's home page and sees at a glance how many cocktails
   their shelf mixes, one row of the cocktails they can make now with a way to
   all of them, and the bottles they own, grouped as on /shelf (on a phone,
   summed up until Show all), each one a click from leaving the shelf, with
   Undo. Search there finds any cocktail by
   name. A first visit is sent to stock the shelf. In German at /de. */

import { expect, test, type Locator, type Page } from '@playwright/test';
import {
	getCard,
	getList,
	getReadyNames,
	getSearchBox,
	isPageFitting,
	PHONE,
	PHOTO_HOST,
	READY_GIMLET,
	WELL_STOCKED,
	WIDE,
} from '#e2e/cocktail-page.ts';
import { readSavedShelf, stockShelf } from '#e2e/browser-storage.ts';

// Gimlet is 1 away, missing Simple Syrup.
const GIN_AND_LIME = ['gin', 'lime-juice'];

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

async function openHome(page: Page, shelf: string[]) {
	await stockShelf(page, shelf);
	await page.goto('/');
}

function getOwnedCard(page: Page) {
	return getList(page, /^On my shelf\b/);
}

function getOwnedGroup(page: Page, name: RegExp) {
	return getOwnedCard(page).getByRole('region', {
		name,
	});
}

// How far Add ingredients starts below the title: under 0 while it sits beside it.
async function getAddBelowTitle(card: Locator) {
	const add = await card.getByRole('link').boundingBox();

	const title = await card
		.getByRole('heading', {
			level: 2,
		})
		.boundingBox();

	return (add?.y ?? Number.NaN) - (title?.y ?? Number.NaN) - (title?.height ?? Number.NaN);
}

async function removeGin(page: Page) {
	await openHome(page, READY_GIMLET);

	const remove = page.getByRole('button', {
		name: 'Remove Gin from your shelf',
	});

	// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
	await expect(remove).toBeVisible();
	await remove.click();
}

test.describe('a first visit', () => {
	test('asks what is in your bar', async ({ page }) => {
		await page.goto('/');

		await expect(
			page.getByRole('heading', {
				level: 1,
			}),
		).toHaveText("What's in your bar?");
	});

	test('says your shelf is empty', async ({ page }) => {
		await page.goto('/');

		await expect(
			page.getByRole('heading', {
				name: 'Your shelf is empty',
			}),
		).toBeVisible();
	});

	test('leads to the shelf', async ({ page }) => {
		await page.goto('/');

		await page
			.getByRole('link', {
				name: 'Stock your shelf',
			})
			.click();

		await expect(page).toHaveURL(/\/shelf$/);
	});

	test('shows no Ready now', async ({ page }) => {
		await page.goto('/');

		await expect(
			page.getByRole('heading', {
				name: 'Your shelf is empty',
			}),
		).toBeVisible();

		await expect(getList(page, /^Ready now\b/)).toHaveCount(0);
	});

	test('shows no On my shelf', async ({ page }) => {
		await page.goto('/');

		await expect(
			page.getByRole('heading', {
				name: 'Your shelf is empty',
			}),
		).toBeVisible();

		await expect(getOwnedCard(page)).toHaveCount(0);
	});

	test('can still search every cocktail', async ({ page }) => {
		await page.goto('/');
		await getSearchBox(page).fill('zombie');

		await expect(getCard(page, 'Zombie')).toBeVisible();
	});
});

test('a shelf that is still loading is not called empty', async ({ page }) => {
	await page.addInitScript(() => {
		// A request that never fires: the shelf read never settles.
		IDBFactory.prototype.open = () => ({}) as IDBOpenDBRequest;
	});

	await page.goto('/');
	await expect(page.getByText('Loading your shelf…')).toBeAttached();

	await expect(
		page.getByRole('heading', {
			name: 'Your shelf is empty',
		}),
	).toHaveCount(0);
});

test('says so when the cocktails cannot be loaded', async ({ page }) => {
	// The connection drops on the catalogue's chunk alone, which only its content names.
	await page.route(/\/immutable\/.+\.js$/, async (route) => {
		const response = await route.fetch();

		if ((await response.text()).includes('Tom Macy')) await route.abort();
		else
			await route.fulfill({
				response,
			});
	});

	const dropped = page.waitForEvent('requestfailed', (request) => request.url().endsWith('.js'));
	await page.goto('/');
	await dropped;

	await expect(
		page.getByText("Couldn't load the cocktails. Check your connection and reload the page."),
	).toBeVisible();
});

test('the header says how many cocktails the shelf mixes', async ({ page }) => {
	await openHome(page, READY_GIMLET);

	await expect(
		page.getByRole('heading', {
			level: 1,
		}),
	).toHaveText('You can mix 2 cocktails');
});

test.describe('Ready now', () => {
	test('shows a cocktail you can mix', async ({ page }) => {
		await openHome(page, READY_GIMLET);

		await expect(getCard(page, 'Gimlet', getList(page, /^Ready now\b/))).toBeVisible();
	});

	test('counts every cocktail you can mix', async ({ page }) => {
		await openHome(page, WELL_STOCKED);

		await expect(
			getList(page, /^Ready now\b/).getByRole('heading', {
				level: 2,
			}),
		).toHaveText(/^Ready now\s*15$/);
	});

	test('fills one row from the start of the list on /cocktails', async ({ page }) => {
		await page.setViewportSize(WIDE);
		await openHome(page, WELL_STOCKED);

		await expect(getReadyNames(page)).toHaveText([
			'Boulevardier',
			'Cardinale',
			'Daiquiri',
			'Fitzgerald',
		]);
	});

	test('keeps to one row as the window narrows', async ({ page }) => {
		await page.setViewportSize(WIDE);
		await openHome(page, WELL_STOCKED);
		await expect(getReadyNames(page)).toHaveCount(4);

		await page.setViewportSize(PHONE);

		await expect(getReadyNames(page)).toHaveText(['Boulevardier']);
	});

	test('See all leads to the cocktails', async ({ page }) => {
		await openHome(page, WELL_STOCKED);

		await page
			.getByRole('link', {
				name: 'See all 15',
			})
			.click();

		await expect(page).toHaveURL(/\/cocktails$/);
	});

	test('when one row holds them all, needs no See all', async ({ page }) => {
		await openHome(page, READY_GIMLET);
		await expect(getCard(page, 'Gimlet', getList(page, /^Ready now\b/))).toBeVisible();

		await expect(
			page.getByRole('link', {
				name: /^See all\b/,
			}),
		).toHaveCount(0);
	});

	test('narrowed to a phone, offers See all past the first', async ({ page }) => {
		await page.setViewportSize(WIDE);
		await openHome(page, READY_GIMLET);
		await expect(getReadyNames(page)).toHaveCount(2);

		await expect(
			page.getByRole('link', {
				name: /^See all\b/,
			}),
		).toHaveCount(0);

		await page.setViewportSize(PHONE);

		await expect(
			page.getByRole('link', {
				name: 'See all 2',
			}),
		).toBeVisible();
	});

	test('with nothing ready, says so', async ({ page }) => {
		// Campari alone makes nothing.
		await openHome(page, ['campari']);

		await expect(getList(page, /^Ready now\b/)).toContainText('Nothing here yet.');
	});
});

test.describe('On my shelf', () => {
	test('counts your bottles', async ({ page }) => {
		await openHome(page, READY_GIMLET);

		await expect(
			getOwnedCard(page).getByRole('heading', {
				level: 2,
			}),
		).toHaveText(/^On my shelf\s*3$/);
	});

	test('lists a bottle under its group', async ({ page }) => {
		await openHome(page, READY_GIMLET);

		await expect(getOwnedGroup(page, /^Spirits\b/)).toContainText('Gin');
	});

	test('counts the bottles in each group', async ({ page }) => {
		await openHome(page, READY_GIMLET);

		await expect(
			getOwnedGroup(page, /^Spirits\b/).getByRole('heading', {
				level: 3,
			}),
		).toHaveText(/^Spirits\s*1$/);
	});

	test('lists the groups in the order /shelf does', async ({ page }) => {
		await openHome(page, READY_GIMLET);

		// By name, Juices would come first.
		await expect(
			getOwnedCard(page).getByRole('heading', {
				level: 3,
			}),
		).toHaveText([/^Spirits\b/, /^Juices\b/, /^Sweeteners\b/]);
	});

	test('Add ingredients leads to the shelf', async ({ page }) => {
		await openHome(page, READY_GIMLET);

		await page
			.getByRole('link', {
				name: 'Add ingredients',
			})
			.click();

		await expect(page).toHaveURL(/\/shelf$/);
	});
});

test.describe('On my shelf on a phone', () => {
	test.beforeEach(async ({ page }) => {
		await page.setViewportSize(PHONE);
	});

	function getShowAll(page: Page) {
		return getOwnedCard(page).getByRole('button', {
			name: 'Show all 11 bottles',
		});
	}

	test('sums up your bottles by group', async ({ page }) => {
		await openHome(page, WELL_STOCKED);

		await expect(getOwnedCard(page)).toContainText('Spirits 3 · Juices 2');
	});

	test('keeps your bottles folded away', async ({ page }) => {
		await openHome(page, WELL_STOCKED);
		await expect(getOwnedCard(page)).toBeVisible();

		await expect(
			page.getByRole('button', {
				name: 'Remove Gin from your shelf',
			}),
		).toBeHidden();
	});

	test('Show all lists every bottle', async ({ page }) => {
		await openHome(page, WELL_STOCKED);

		// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
		await expect(getShowAll(page)).toBeVisible();
		await getShowAll(page).click();

		await expect(
			page.getByRole('button', {
				name: 'Remove Gin from your shelf',
			}),
		).toBeVisible();
	});

	test('puts Add ingredients under the title once one line is too narrow for both', async ({
		page,
	}) => {
		await openHome(page, WELL_STOCKED);

		await page.setViewportSize({
			width: 430,
			height: 844,
		});

		await expect.poll(() => getAddBelowTitle(getOwnedCard(page))).toBeLessThan(0);

		await page.setViewportSize({
			width: 360,
			height: 844,
		});

		await expect.poll(() => getAddBelowTitle(getOwnedCard(page))).toBeGreaterThanOrEqual(0);
	});
});

test.describe('removing a bottle', () => {
	test('takes it off your shelf', async ({ page }) => {
		await removeGin(page);

		await expect.poll(() => readSavedShelf(page)).not.toContain('gin');
	});

	test('changes what you can mix', async ({ page }) => {
		await removeGin(page);

		await expect(
			page.getByRole('heading', {
				level: 1,
			}),
		).toHaveText('You can mix 0 cocktails');
	});

	test('drops a group left with no bottle', async ({ page }) => {
		await removeGin(page);

		await expect(getOwnedGroup(page, /^Spirits\b/)).toHaveCount(0);
	});

	test('says so', async ({ page }) => {
		await removeGin(page);

		await expect(page.getByText('Gin removed from your shelf')).toBeVisible();
	});

	test('can be undone', async ({ page }) => {
		await removeGin(page);

		await page
			.getByRole('button', {
				name: 'Undo',
			})
			.click();

		await expect(getOwnedGroup(page, /^Spirits\b/)).toContainText('Gin');
	});

	test('undone, is back on the shelf after a reload', async ({ page }) => {
		await removeGin(page);
		await expect.poll(() => readSavedShelf(page)).not.toContain('gin');

		await page
			.getByRole('button', {
				name: 'Undo',
			})
			.click();

		await expect.poll(() => readSavedShelf(page)).toContain('gin');
		await page.reload();

		await expect(getOwnedGroup(page, /^Spirits\b/)).toContainText('Gin');
	});
});

test.describe('search', () => {
	test('finds a cocktail far from your shelf', async ({ page }) => {
		await openHome(page, READY_GIMLET);
		await getSearchBox(page).fill('zombie');

		await expect(getCard(page, 'Zombie')).toBeVisible();
	});

	test('puts Ready now aside while it runs', async ({ page }) => {
		await openHome(page, READY_GIMLET);
		await getSearchBox(page).fill('zombie');
		await expect(getCard(page, 'Zombie')).toBeVisible();

		await expect(getList(page, /^Ready now\b/)).toHaveCount(0);
	});

	test('puts On my shelf aside while it runs', async ({ page }) => {
		await openHome(page, READY_GIMLET);
		await getSearchBox(page).fill('zombie');
		await expect(getCard(page, 'Zombie')).toBeVisible();

		await expect(getOwnedCard(page)).toHaveCount(0);
	});

	test('cleared, brings Ready now back', async ({ page }) => {
		await openHome(page, READY_GIMLET);
		await getSearchBox(page).fill('zombie');

		await page
			.getByRole('button', {
				name: 'Clear search',
			})
			.click();

		await expect(getList(page, /^Ready now\b/)).toBeVisible();
	});

	test('a missing ingredient in a result can be added', async ({ page }) => {
		await openHome(page, GIN_AND_LIME);
		await getSearchBox(page).fill('gimlet');

		const add = getCard(page, 'Gimlet').getByRole('button', {
			name: 'Add Simple Syrup to your shelf',
		});

		await expect(add).toBeVisible();
		await add.click();

		await expect.poll(() => readSavedShelf(page)).toContain('simple-syrup');
	});
});

test.describe('in German', () => {
	test('Ready now speaks German at /de', async ({ page }) => {
		await stockShelf(page, READY_GIMLET);
		await page.goto('/de');

		await expect(getList(page, /^Jetzt mixbar\b/)).toBeVisible();
	});

	test('On my shelf speaks German at /de', async ({ page }) => {
		await stockShelf(page, READY_GIMLET);
		await page.goto('/de');

		await expect(
			getList(page, /^In meiner Bar\b/).getByRole('region', {
				name: /^Säfte\b/,
			}),
		).toContainText('Limettensaft');
	});

	test('On my shelf fits a 320 px phone', async ({ page }) => {
		await page.setViewportSize({
			width: 320,
			height: 700,
		});

		// Eleven bottles: with a count of one digit, even a row that cannot wrap fits.
		await stockShelf(page, WELL_STOCKED);
		await page.goto('/de');

		const card = getList(page, /^In meiner Bar\b/);

		await expect(card.getByRole('link')).toHaveText('Zutaten hinzufügen');
		expect.soft(await isPageFitting(page)).toBe(true);
		expect.soft(await getAddBelowTitle(card)).toBeGreaterThanOrEqual(0);
	});

	test('See all leads to the German list', async ({ page }) => {
		await stockShelf(page, WELL_STOCKED);
		await page.goto('/de');

		await page
			.getByRole('link', {
				name: 'Alle 15 ansehen',
			})
			.click();

		await expect(page).toHaveURL(/\/de\/cocktails$/);
	});
});
