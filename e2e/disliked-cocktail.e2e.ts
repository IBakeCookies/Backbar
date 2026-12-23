/* A user who dislikes a cocktail still sees it everywhere it belongs, marked
   with a thumbs down and in the place it would have unrated, so a friend at
   their bar sees the closest match first: in /cocktails' lists and search,
   Home's Ready now, Not made in a while and Most made, Buy next's names, Similar,
   the IBA list and an ingredient's page. Similar lists cocktails until five they do not dislike are shown,
   each with how alike it is. Buy next still ranks a bottle by the cocktails it
   makes ready that they do not dislike; Surprise me still passes over one they
   dislike. In German at /de. */

import { expect, test, type Locator, type Page } from '@playwright/test';
import {
	getCard,
	getList,
	getRatingMark,
	getSearchBox,
	getSimilar,
	PHOTO_HOST,
	WELL_STOCKED,
	WIDE,
} from '#e2e/cocktail-page.ts';
import { stockMadeLog, stockRatings, stockShelf } from '#e2e/browser-storage.ts';

type Ratings = Record<string, 'like' | 'dislike'>;

// Makes Gimlet and Tom Macy's Gimlet, nothing else; by name Gimlet comes first.
const READY_GIMLET = ['gin', 'lime-juice', 'simple-syrup'];
// Six cocktails are 1 away; by name French Gimlet comes first.
const GIN_AND_LIME = ['gin', 'lime-juice'];
// Makes only Gin & Tonic.
const GIN_AND_TONIC = ['gin', 'tonic'];
// Buy next: Orange, Blood Orange Juice or Orange juice makes Screwdriver ready, Coffee liqueur Black Russian.
const VODKA = ['vodka'];
const READY_NOW = /^Ready now\b/;

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

async function open(page: Page, path: string, shelf: string[], ratings: Ratings) {
	// The shelf write creates the database the ratings go into.
	await stockShelf(page, shelf);
	await stockRatings(page, ratings);
	await page.goto(path);
}

function getCardNames(scope: Locator) {
	return scope.getByRole('article').getByRole('heading', {
		level: 3,
	});
}

function getPageTitle(page: Page, name: string) {
	return page.getByRole('heading', {
		level: 1,
		name,
		exact: true,
	});
}

test.describe('on /cocktails', () => {
	test('lists a cocktail you dislike in its place in Ready now', async ({ page }) => {
		await open(page, '/cocktails', READY_GIMLET, {
			gimlet: 'dislike',
		});

		await expect(getCardNames(getList(page, READY_NOW))).toHaveText([
			'Gimlet',
			'Tom Macy’s Gimlet',
		]);
	});

	test('counts a cocktail you dislike in Ready now', async ({ page }) => {
		await open(page, '/cocktails', READY_GIMLET, {
			gimlet: 'dislike',
		});

		await expect(
			getList(page, READY_NOW).getByRole('heading', {
				level: 2,
			}),
		).toHaveText(/^Ready now\s*2$/);
	});

	test('lists a cocktail you dislike in its place in a list further away', async ({ page }) => {
		await open(page, '/cocktails', GIN_AND_LIME, {
			'french-gimlet': 'dislike',
		});

		const oneAway = getList(page, /^1 ingredient away\b/);

		await oneAway
			.getByRole('button', {
				name: /^Show all\b/,
			})
			.click();

		await expect(getCardNames(oneAway)).toHaveText([
			'French Gimlet',
			'Gibson',
			'Gimlet',
			'Gin & Tonic',
			'Martini',
			'Tom Macy’s Gimlet',
		]);
	});

	test('lists a cocktail you dislike in its place among what a search finds', async ({ page }) => {
		await open(page, '/cocktails', READY_GIMLET, {
			gimlet: 'dislike',
		});

		await getSearchBox(page).fill('gimlet');

		// Gimlet is ready, so by what it misses it comes first.
		await expect(getCardNames(page.getByRole('main'))).toHaveText([
			'Gimlet',
			'Tom Macy’s Gimlet',
			'French Gimlet',
			'Cucumber Gimlet',
			'Creole Gimlet',
		]);
	});

	test('offers no Show disliked', async ({ page }) => {
		await open(page, '/cocktails', READY_GIMLET, {
			gimlet: 'dislike',
		});

		await expect(page.getByRole('complementary')).toBeVisible();

		await expect(
			page.getByRole('checkbox', {
				name: 'Show disliked',
			}),
		).toHaveCount(0);
	});

	test('a card of a cocktail you dislike marks it Disliked', async ({ page }) => {
		await open(page, '/cocktails', READY_GIMLET, {
			gimlet: 'dislike',
		});

		await expect(
			getRatingMark(getCard(page, 'Gimlet', getList(page, READY_NOW)), 'Disliked'),
		).toBeVisible();
	});

	test('a card of a cocktail you dislike, found by name, marks it Disliked', async ({ page }) => {
		await open(page, '/cocktails', READY_GIMLET, {
			gimlet: 'dislike',
		});

		await getSearchBox(page).fill('Gimlet');

		await expect(getRatingMark(getCard(page, 'Gimlet'), 'Disliked')).toBeVisible();
	});

	test('a card of a cocktail you like marks it Liked', async ({ page }) => {
		await open(page, '/cocktails', READY_GIMLET, {
			gimlet: 'like',
		});

		await expect(getRatingMark(getCard(page, 'Gimlet'), 'Liked')).toBeVisible();
	});

	test('a card of a cocktail you have not rated marks neither', async ({ page }) => {
		await open(page, '/cocktails', READY_GIMLET, {
			gimlet: 'like',
		});

		await expect(getCard(page, 'Tom Macy’s Gimlet')).toBeVisible();

		await expect(
			getRatingMark(getCard(page, 'Tom Macy’s Gimlet'), /^(Liked|Disliked)$/),
		).toHaveCount(0);
	});

	test('marks it Disliked in German at /de/cocktails', async ({ page }) => {
		await open(page, '/de/cocktails', READY_GIMLET, {
			gimlet: 'dislike',
		});

		await expect(getRatingMark(getCard(page, 'Gimlet'), 'Nicht gemocht')).toBeVisible();
	});
});

test.describe('Surprise me', () => {
	async function surprise(page: Page) {
		const button = getList(page, READY_NOW).getByRole('button', {
			name: 'Surprise me',
			exact: true,
		});

		// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
		await expect(button).toBeVisible();
		await button.click();
	}

	test('opens a cocktail you dislike when no other is ready', async ({ page }) => {
		await open(page, '/cocktails', GIN_AND_TONIC, {
			'gin-tonic': 'dislike',
		});

		await surprise(page);

		await expect(getPageTitle(page, 'Gin & Tonic')).toBeVisible();
	});

	test('passes over a cocktail you dislike while another is ready', async ({ page }) => {
		// The first of Ready now, were every ready cocktail drawn from.
		await page.addInitScript(() => {
			Math.random = () => 0;
		});

		await open(page, '/cocktails', READY_GIMLET, {
			gimlet: 'dislike',
		});

		await surprise(page);

		await expect(getPageTitle(page, 'Tom Macy’s Gimlet')).toBeVisible();
	});
});

test.describe('on the home page', () => {
	test('lists a cocktail you dislike in its place in Ready now', async ({ page }) => {
		await open(page, '/', READY_GIMLET, {
			gimlet: 'dislike',
		});

		await expect(getCardNames(getList(page, READY_NOW))).toHaveText([
			'Gimlet',
			'Tom Macy’s Gimlet',
		]);
	});

	test('counts a cocktail you dislike in how many you can mix', async ({ page }) => {
		await open(page, '/', READY_GIMLET, {
			gimlet: 'dislike',
		});

		await expect(
			page.getByRole('heading', {
				level: 1,
			}),
		).toHaveText('You can mix 2 cocktails');
	});
});

test.describe('Buy next', () => {
	function getBuyNext(page: Page) {
		return getList(page, /^Buy next\b/);
	}

	function getRow(page: Page, bottle: string) {
		return getBuyNext(page)
			.getByRole('listitem')
			.filter({
				has: page.getByRole('button', {
					name: `Add ${bottle} to your shelf`,
					exact: true,
				}),
			});
	}

	test('ranks a bottle by the cocktails it makes ready that you do not dislike', async ({
		page,
	}) => {
		// Club soda makes six ready, Gin Fizz and John Collins among them; counted, it would lead.
		await open(page, '/', WELL_STOCKED, {
			'gin-fizz': 'dislike',
			'john-collins': 'dislike',
		});

		await expect(getBuyNext(page).getByRole('button')).toHaveText([
			'Cointreau',
			'Dry Curaçao',
			'Orange Curaçao',
			'Triple Sec',
			'Honey Syrup',
			'Club soda',
			'Orange',
			'Blood Orange Juice',
			'Orange juice',
			'Grenadine Syrup',
			'Champagne',
			'Prosecco',
			'Sparkling wine',
		]);
	});

	test('breaks a tie for the bottle that also makes a cocktail you dislike ready', async ({
		page,
	}) => {
		// Each makes one you do not dislike ready; by how many each brings closer, Dry Vermouth would come third.
		await open(page, '/', READY_GIMLET, {
			gibson: 'dislike',
		});

		await expect(getBuyNext(page).getByRole('button')).toHaveText([
			'Dry Vermouth',
			'Angostura aromatic bitters',
			'Light Rum',
			'St-Germain',
			'Tonic',
		]);
	});

	test('says how many cocktails you dislike a bottle also makes ready', async ({ page }) => {
		await open(page, '/', READY_GIMLET, {
			gibson: 'dislike',
		});

		await expect(getRow(page, 'Dry Vermouth')).toContainText(/\+1 ready\s*·\s*1 disliked/);
	});

	test('names the cocktails you dislike in name order, marked Disliked', async ({ page }) => {
		await open(page, '/', READY_GIMLET, {
			gibson: 'dislike',
		});

		await expect(getRow(page, 'Dry Vermouth').getByRole('paragraph')).toMatchAriaSnapshot(`
			- paragraph:
			  - text: Gibson
			  - img "Disliked"
			  - text: ", Martini"
		`);
	});

	test('puts a bottle that makes only cocktails you dislike ready after the rest', async ({
		page,
	}) => {
		await open(page, '/', VODKA, {
			screwdriver: 'dislike',
		});

		await expect(getBuyNext(page).getByRole('button')).toHaveText([
			'Coffee liqueur',
			'Orange',
			'Blood Orange Juice',
			'Orange juice',
		]);
	});

	test('says how many cocktails you dislike such a bottle makes ready', async ({ page }) => {
		await open(page, '/', VODKA, {
			screwdriver: 'dislike',
		});

		await expect(getRow(page, 'Orange')).toContainText('1 disliked');
	});

	test('gives such a bottle no ready count', async ({ page }) => {
		await open(page, '/', VODKA, {
			screwdriver: 'dislike',
		});

		await expect(getRow(page, 'Orange')).toBeVisible();

		await expect(getRow(page, 'Orange')).not.toContainText('ready');
	});

	test('puts no dot before such a bottle’s disliked count', async ({ page }) => {
		await open(page, '/', VODKA, {
			screwdriver: 'dislike',
		});

		await expect(getRow(page, 'Orange')).toBeVisible();

		await expect(getRow(page, 'Orange')).not.toContainText('·');
	});

	test('says how many cocktails you dislike in German at /de', async ({ page }) => {
		await open(page, '/de', READY_GIMLET, {
			gibson: 'dislike',
		});

		await expect(
			getList(page, /^Als Nächstes kaufen\b/)
				.getByRole('listitem')
				.filter({
					has: page.getByRole('button', {
						name: 'Trockener Wermut zur Bar hinzufügen',
						exact: true,
					}),
				}),
		).toContainText(/\+1 mixbar\s*·\s*1 nicht gemocht/);
	});
});

test.describe('Similar cocktails', () => {
	test('lists a cocktail you dislike in its place among the similar ones', async ({ page }) => {
		// Batanga is the third most like a Margarita, so Tequila Matador, the sixth, makes five not disliked.
		await open(page, '/cocktail/margarita', [], {
			batanga: 'dislike',
		});

		await expect(getSimilar(page).getByRole('link')).toHaveText([
			'Pinky Gonzales',
			'Frozen Margarita',
			'Batanga',
			'Matador',
			'Mezcal Margarita',
			'Tequila Matador',
		]);
	});

	test('marks a cocktail you dislike Disliked', async ({ page }) => {
		await open(page, '/cocktail/margarita', [], {
			batanga: 'dislike',
		});

		await expect(
			getRatingMark(
				getSimilar(page)
					.getByRole('listitem')
					.filter({
						has: page.getByRole('link', {
							name: 'Batanga',
							exact: true,
						}),
					}),
				'Disliked',
			),
		).toBeVisible();
	});
});

test('a cocktail you dislike and have made is marked Disliked in every list of those you made', async ({
	page,
}) => {
	await stockShelf(page, WELL_STOCKED);

	await stockRatings(page, {
		negroni: 'dislike',
		daiquiri: 'like',
	});

	// Midday in Berlin, over 30 days ago.
	await stockMadeLog(page, [
		['negroni', '2026-11-10T12:00:00+01:00'],
		['daiquiri', '2026-11-11T12:00:00+01:00'],
	]);

	await page.goto('/');

	for (const list of [
		getList(page, /^Not made in a while$/),
		getList(page, /^Your bar in numbers$/).getByRole('region', {
			name: 'Most made',
			exact: true,
		}),
	]) {
		const rows = list.getByRole('listitem');

		await expect
			.soft(
				getRatingMark(
					rows.filter({
						hasText: 'Negroni',
					}),
					'Disliked',
				),
			)
			.toBeVisible();

		// Only a dislike is marked, as in Buy next and Similar.
		await expect.soft(getRatingMark(list, /^(Liked|Disliked)$/)).toHaveCount(1);
	}

	await page.goto('/iba');

	await expect(
		page.getByRole('link', {
			name: 'Negroni',
			exact: true,
		}),
	).toBeVisible();

	await expect
		.soft(
			getRatingMark(
				page.getByRole('main').getByRole('listitem').filter({
					hasText: 'Negroni',
				}),
				'Disliked',
			),
		)
		.toBeVisible();

	await expect.soft(getRatingMark(page.getByRole('main'), /^(Liked|Disliked)$/)).toHaveCount(1);
});

test.describe('on an ingredient’s page', () => {
	test('lists a cocktail you dislike in its place among the cocktails with it', async ({
		page,
	}) => {
		// Four to a row: all four cocktails with Cachaça fit.
		await page.setViewportSize(WIDE);

		await open(page, '/ingredient/cachaca', [], {
			caipirinha: 'dislike',
		});

		// Caipirinha and Rabo de Galo each miss three, Cameo and Kiwito six.
		await expect(getCardNames(getList(page, /^Cocktails with Cachaça$/))).toHaveText([
			'Caipirinha',
			'Rabo de Galo',
			'Cameo',
			'Kiwito',
		]);
	});

	test('lists a cocktail you dislike in its place among what buying it makes ready', async ({
		page,
	}) => {
		await open(page, '/ingredient/club-soda', WELL_STOCKED, {
			americano: 'dislike',
		});

		await expect(getList(page, /^Buying it$/).getByRole('link')).toHaveText([
			/^Americano\b/,
			'Gin Fizz',
			'John Collins',
			'Rome With a View',
			'Tonic Rickey',
			'Whisky Highball',
		]);
	});

	test('marks a cocktail you dislike Disliked among what buying it makes ready', async ({
		page,
	}) => {
		await open(page, '/ingredient/club-soda', WELL_STOCKED, {
			americano: 'dislike',
		});

		await expect(
			getRatingMark(
				getList(page, /^Buying it$/)
					.getByRole('listitem')
					.filter({
						hasText: 'Americano',
					}),
				'Disliked',
			),
		).toBeVisible();
	});
});
