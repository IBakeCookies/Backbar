/* A user with bottles on their shelf sees on the home page which one bottle to
   buy next: up to six rows, three to a line, ranked by how many cocktails each
   makes ready (those they dislike apart: e2e/disliked-cocktail.e2e.ts), each
   naming those cocktails and how many more it brings one step closer, every
   bottle a click from the shelf, with Undo. Bottles that make the same
   cocktails ready share a row. In German at /de. */

import { expect, test, type Page } from '@playwright/test';
import {
	getCard,
	getList,
	getSearchBox,
	PHOTO_HOST,
	WELL_STOCKED,
	WIDE,
} from '#e2e/cocktail-page.ts';
import { readSavedShelf, stockShelf } from '#e2e/browser-storage.ts';

// Lime or Lime juice makes Gimlet and Tom Macy's Gimlet ready; then Angostura,
// Club soda, Dry Vermouth and Raspberry Syrup make two each, then Cointreau,
// Dry Curaçao, Orange Curaçao or Triple Sec one. 17 rows in all.
const GIN_LEMON_SUGAR = ['gin', 'lemon-juice', 'simple-syrup'];
// Navy Strength Gin, Old Tom Gin or Gin makes 9 ready, the orange liqueurs 3, Honey Syrup 3,
// then rows of 2.
const NO_GIN_NO_LIME = WELL_STOCKED.filter((id) => id !== 'gin' && id !== 'lime-juice');
// Orange, Blood Orange Juice or Orange juice makes Screwdriver ready, bringing 44, 41
// and 41 more closer; Coffee liqueur makes Black Russian. Two rows.
const VODKA = ['vodka'];
// Becherovka makes Beton ready and brings no other cocktail closer.
const TONIC = ['tonic'];
// No single bottle makes a cocktail ready.
const ABSINTHE = ['absinthe'];

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

async function openHome(page: Page, shelf: string[]) {
	await stockShelf(page, shelf);
	await page.goto('/');
}

function getBuyNext(page: Page) {
	return getList(page, /^Buy next\b/);
}

// Unscoped: `filter({ has })` resolves it inside each row.
function getAddButton(page: Page, bottle: string) {
	return page.getByRole('button', {
		name: `Add ${bottle} to your shelf`,
		exact: true,
	});
}

function getRow(page: Page, bottle: string) {
	return getBuyNext(page)
		.getByRole('listitem')
		.filter({
			has: getAddButton(page, bottle),
		});
}

function getBuyNextAddButton(page: Page, bottle: string) {
	return getBuyNext(page).locator(getAddButton(page, bottle));
}

async function addClubSoda(page: Page) {
	await openHome(page, GIN_LEMON_SUGAR);

	const add = getBuyNextAddButton(page, 'Club soda');

	// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
	await expect(add).toBeVisible();
	await add.click();
}

test.describe('Buy next', () => {
	test('shows the six bottles that make the most cocktails ready, most first', async ({ page }) => {
		await openHome(page, NO_GIN_NO_LIME);

		await expect(getBuyNext(page).getByText(/^\+\d+ ready$/)).toHaveText([
			'+9 ready',
			'+3 ready',
			'+3 ready',
			'+2 ready',
			'+2 ready',
			'+2 ready',
		]);
	});

	test('lays its rows out three to a line, however wide the window', async ({ page }) => {
		// Wide enough for four cards to a line elsewhere.
		await page.setViewportSize(WIDE);
		await openHome(page, NO_GIN_NO_LIME);

		await expect(getBuyNext(page).getByRole('list')).toHaveCSS(
			'grid-template-columns',
			/^\S+ \S+ \S+$/,
		);
	});

	test('breaks a tie by how many more cocktails a bottle brings one step closer', async ({
		page,
	}) => {
		await openHome(page, GIN_LEMON_SUGAR);

		// By id, Angostura would lead the five that make two ready.
		await expect(getBuyNext(page).getByRole('button')).toHaveText([
			'Lime',
			'Lime juice',
			'Angostura aromatic bitters',
			'Club soda',
			'Dry Vermouth',
			'Raspberry Syrup',
			'Cointreau',
			'Dry Curaçao',
			'Orange Curaçao',
			'Triple Sec',
		]);
	});

	test('puts bottles that make the same cocktails ready in one row', async ({ page }) => {
		await openHome(page, VODKA);

		await expect(getBuyNext(page).getByText(/^\+\d+ ready$/)).toHaveCount(2);
	});

	test('lists a row by how many more cocktails each bottle brings closer', async ({ page }) => {
		await openHome(page, VODKA);

		// By id, Blood Orange Juice would come first.
		await expect(getBuyNext(page).getByRole('button')).toHaveText([
			'Orange',
			'Blood Orange Juice',
			'Orange juice',
			'Coffee liqueur',
		]);
	});

	test('names the cocktails a bottle makes ready', async ({ page }) => {
		await openHome(page, GIN_LEMON_SUGAR);

		await expect(
			getRow(page, 'Lime').getByText('Gimlet, Tom Macy’s Gimlet', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('says how many more cocktails a bottle brings one step closer', async ({ page }) => {
		await openHome(page, GIN_LEMON_SUGAR);

		await expect(getRow(page, 'Raspberry Syrup')).toContainText('2 one step closer');
	});

	test('offers the bottles of one row as alternatives', async ({ page }) => {
		await openHome(page, VODKA);

		await expect(
			getRow(page, 'Orange').getByText('or', {
				exact: true,
			}),
		).toHaveCount(1);
	});

	test('puts a row’s bottles first, its ready count beside or below them', async ({ page }) => {
		await openHome(page, VODKA);

		const readyCount = getRow(page, 'Orange').getByText(/^\+\d+ ready$/);
		const firstBottle = getBuyNextAddButton(page, 'Orange');
		await expect(readyCount).toBeVisible();

		await expect
			.poll(
				async () =>
					((await readyCount.boundingBox())?.y ?? Number.NaN) -
					((await firstBottle.boundingBox())?.y ?? Number.NaN),
			)
			.toBeGreaterThanOrEqual(0);
	});

	test('says nothing of cocktails brought closer when a bottle brings none', async ({ page }) => {
		await openHome(page, TONIC);
		await expect(getRow(page, 'Becherovka')).toBeVisible();

		await expect(getRow(page, 'Becherovka')).not.toContainText('closer');
	});

	test('adds a bottle to your shelf', async ({ page }) => {
		await addClubSoda(page);

		await expect.poll(() => readSavedShelf(page)).toContain('club-soda');
	});

	test('double-clicking a bottle adds only that one', async ({ page }) => {
		await openHome(page, WELL_STOCKED);
		const add = getBuyNextAddButton(page, 'Orange Curaçao');
		await expect(add).toBeVisible();

		// The next row moves up under the pointer, where the second click lands.
		await add.dblclick();

		await expect(add).toHaveCount(0);

		await expect
			.poll(() => readSavedShelf(page))
			.toEqual([...WELL_STOCKED, 'orange-curacao'].sort());
	});

	test('an added bottle can be undone', async ({ page }) => {
		await addClubSoda(page);
		await expect.poll(() => readSavedShelf(page)).toContain('club-soda');

		await page
			.getByRole('button', {
				name: 'Undo',
			})
			.click();

		await expect.poll(() => readSavedShelf(page)).not.toContain('club-soda');
	});

	test('drops a bottle once it is on your shelf', async ({ page }) => {
		await addClubSoda(page);

		await expect(getBuyNextAddButton(page, 'Club soda')).toHaveCount(0);
	});

	test('comes before On my shelf', async ({ page }) => {
		await openHome(page, GIN_LEMON_SUGAR);

		await expect(
			page.getByRole('heading', {
				level: 2,
				name: /^(Buy next|On my shelf)\b/,
			}),
		).toHaveText(['Buy next', /^On my shelf\b/]);
	});

	test('stays away when no bottle makes a cocktail ready', async ({ page }) => {
		await openHome(page, ABSINTHE);
		// The shelf drops an id the catalogue lacks, so this proves it holds Absinthe.
		await expect(getList(page, /^On my shelf\b/)).toContainText('Absinthe');

		await expect(getBuyNext(page)).toHaveCount(0);
	});

	test('steps aside while you search', async ({ page }) => {
		await openHome(page, GIN_LEMON_SUGAR);
		await getSearchBox(page).fill('zombie');
		await expect(getCard(page, 'Zombie')).toBeVisible();

		await expect(getBuyNext(page)).toHaveCount(0);
	});

	test('speaks German at /de', async ({ page }) => {
		await stockShelf(page, VODKA);
		await page.goto('/de');

		// Orange, Blood Orange Juice or Orange juice share the first row.
		await expect(
			getList(page, /^Als Nächstes kaufen\b/).getByText('oder', {
				exact: true,
			}),
		).toHaveCount(1);
	});
});
