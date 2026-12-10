/* On the home page, below Buy next, a user sees the cocktails they like and
   dislike, what their likes say about their taste (the tags they share most,
   how strong they like them), and their bar in numbers: how much of every
   cocktail they can mix, the totals, and the five bottles their ready
   cocktails use most. */

import { expect, test, type Page } from '@playwright/test';
import { getList, openCocktail, PHOTO_HOST, rate, WELL_STOCKED, WIDE } from '#e2e/cocktail-page.ts';
import { stockRatings, stockShelf } from '#e2e/browser-storage.ts';

// WELL_STOCKED makes 14; Gin & Tonic is the one disliked cocktail among them,
// so 13 stay ready. Tags past the six list tags, and strength:
const RATINGS = {
	americano: 'like', // Bitter; 9.77 %, weak; 1 missing
	daiquiri: 'like', // no tag left; 18.29 %, medium
	gimlet: 'like', // Sour; 21.33 %, strong
	martini: 'like', // Dry; 27.2 %, strong
	negroni: 'like', // Negroni, Bitter; 25.15 %, strong
	'old-fashioned': 'like', // Old Fashioned; 33.6 %, strong
	'shirley-temple': 'like', // Virgin; 0 %, non-alcoholic
	'gin-blossom': 'dislike', // no tag; its id sorts before gin-tonic, its name after
	'gin-tonic': 'dislike', // Summer; ready
	zombie: 'dislike', // Tiki
} as const;

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

async function openHome(
	page: Page,
	shelf: string[],
	ratings: Record<string, 'like' | 'dislike'>,
	path = '/',
) {
	await stockShelf(page, shelf);
	await stockRatings(page, ratings);
	await page.goto(path);
}

function getPart(page: Page, name: string) {
	return getList(page, new RegExp(`^${name}$`));
}

async function openFromPart(page: Page, part: 'Liked' | 'Disliked', cocktail: string) {
	const link = getPart(page, part).getByRole('link', {
		name: cocktail,
		exact: true,
	});

	// Fails in seconds, not on the click's 60 s timeout, while the link is absent.
	await expect(link).toBeVisible();
	await link.click();
}

test.describe('Likes', () => {
	test('lists the cocktails you like, by name', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		await expect(getPart(page, 'Liked').getByRole('link')).toHaveText([
			'Americano',
			'Daiquiri',
			'Gimlet',
			'Martini',
			'Negroni',
			'Old Fashioned',
			'Shirley Temple',
		]);
	});

	test('says what a liked cocktail is missing', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		await expect(
			getPart(page, 'Liked')
				.getByRole('listitem')
				.filter({
					has: page.getByRole('link', {
						name: 'Americano',
						exact: true,
					}),
				}),
		).toContainText('1 missing');
	});

	test('opens a liked cocktail', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		await openFromPart(page, 'Liked', 'Negroni');

		await expect(page).toHaveURL(/\/cocktail\/negroni$/);
	});

	test('lists the cocktails you dislike, by name', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		await expect(getPart(page, 'Disliked').getByRole('link')).toHaveText([
			'Gin & Tonic',
			'Gin Blossom',
			'Zombie',
		]);
	});

	test('opens a disliked cocktail, where the dislike can be taken back', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		await openFromPart(page, 'Disliked', 'Zombie');

		await expect(page).toHaveURL(/\/cocktail\/zombie$/);
	});

	test('a cocktail you like on its page is listed', async ({ page }) => {
		await openCocktail(page, 'gimlet', WELL_STOCKED);
		await rate(page, 'Like');

		await page
			.getByRole('link', {
				name: 'Home',
				exact: true,
			})
			.click();

		await expect(getPart(page, 'Liked').getByRole('link')).toHaveText(['Gimlet']);
	});
});

test.describe('Your taste', () => {
	test('shows the five tags your liked cocktails share most, list tags left out', async ({
		page,
	}) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		// Virgin ties with four others at one and loses on its name.
		await expect(getPart(page, 'You like').getByRole('listitem')).toHaveText([
			/^Bitter\b/,
			/^Dry\b/,
			/^Negroni\b/,
			/^Old Fashioned\b/,
			/^Sour\b/,
		]);
	});

	test('counts the liked cocktails that carry each tag', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		await expect(getPart(page, 'You like').getByRole('listitem').first()).toHaveText(
			/^Bitter\s*×2$/,
		);
	});

	test('shows the tags of the cocktails you dislike', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		await expect(getPart(page, 'You avoid').getByRole('listitem')).toHaveText([
			/^Summer\b/,
			/^Tiki\b/,
		]);
	});

	test('shows the average strength of your liked cocktails', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		await expect(getPart(page, 'Preferred strength')).toContainText('19%');
	});

	test('names the band your average falls in', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		// 19% is past weak's 13 and within medium's 20.
		await expect(getPart(page, 'Preferred strength')).toContainText(
			'average of your liked cocktails · Medium',
		);
	});

	test('splits your liked cocktails into weak, medium and strong', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		// Shirley Temple, non-alcoholic, counts as weak.
		await expect(getPart(page, 'Preferred strength').getByRole('listitem')).toHaveText([
			/^Weak\s*28\.6%$/,
			/^Medium\s*14\.3%$/,
			/^Strong\s*57\.1%$/,
		]);
	});
});

test.describe('Your bar in numbers', () => {
	test('shows the share of every cocktail you can mix', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		await expect(getPart(page, 'Availability')).toContainText('1.9%');
	});

	test('says how many of every cocktail are ready, a disliked one not counted', async ({
		page,
	}) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		await expect(getPart(page, 'Availability')).toContainText('13 of 693 cocktails ready now');
	});

	test('puts the number of ready cocktails before their share', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		await expect(getPart(page, 'Availability')).toHaveText(/13 of 693 cocktails ready now.*1\.9%/);
	});

	test('counts every cocktail, your bottles, and the cocktails you like and dislike', async ({
		page,
	}) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		await expect(getPart(page, 'Your bar in numbers')).toContainText(
			/Cocktails\s*693\s*Bottles\s*11\s*Liked\s*7\s*Disliked\s*3/,
		);
	});
});

test.describe('Busiest bottles', () => {
	/** Inside Your bar in numbers, so a card of its own fails every test here. */
	function getBusiestBottles(page: Page, card = 'Your bar in numbers', part = 'Busiest bottles') {
		return getPart(page, card).getByRole('region', {
			name: part,
			exact: true,
		});
	}

	function getBottleRow(page: Page, name: string) {
		return getBusiestBottles(page)
			.getByRole('listitem')
			.filter({
				hasText: new RegExp(`^${name}\\s*\\d+$`),
			});
	}

	test('lists the five bottles your ready cocktails use most', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		await expect(getBusiestBottles(page).getByRole('listitem')).toHaveText([
			/^Gin\s*\d+$/,
			/^Simple Syrup\s*\d+$/,
			/^Campari\s*\d+$/,
			/^Sweet Vermouth\s*\d+$/,
			/^Angostura aromatic bitters\s*\d+$/,
		]);
	});

	test('counts the ready cocktails a bottle goes into', async ({ page }) => {
		await openHome(page, WELL_STOCKED, {});

		await expect(getBottleRow(page, 'Gin')).toHaveText(/^Gin\s*10$/);
	});

	// Gin & Tonic is ready, so Gin would read 10.
	test('leaves out a cocktail you dislike', async ({ page }) => {
		await openHome(page, WELL_STOCKED, {
			'gin-tonic': 'dislike',
		});

		await expect(getBottleRow(page, 'Gin')).toHaveText(/^Gin\s*9$/);
	});

	test('says how many cocktails are ready', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS);

		await expect(getBusiestBottles(page)).toContainText(
			'How many of your 13 ready cocktails each one goes into.',
		);
	});

	// Gin and Tonic make only Gin & Tonic.
	test('with one cocktail ready, says so in the singular', async ({ page }) => {
		await openHome(page, ['gin', 'tonic'], {});

		await expect(getBusiestBottles(page)).toContainText(
			'The bottles your one ready cocktail uses.',
		);
	});

	// Tonic alone makes nothing.
	test('with nothing ready, says how to fill it', async ({ page }) => {
		await openHome(page, ['tonic'], {});

		await expect(getBusiestBottles(page)).toContainText(
			'Once a cocktail is ready, the bottles it uses show here.',
		);
	});

	test('names the bottles in German', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS, '/de');

		await expect(
			getBusiestBottles(page, 'Deine Bar in Zahlen', 'Meistgenutzte Flaschen').getByRole(
				'listitem',
			),
		).toHaveText([
			/^Gin\s*\d+$/,
			/^Zuckersirup\s*\d+$/,
			/^Campari\s*\d+$/,
			/^Süßer Wermut\s*\d+$/,
			/^Angostura Aromatic Bitters\s*\d+$/,
		]);
	});
});

test.describe('with nothing rated', () => {
	test('Liked says how to fill it', async ({ page }) => {
		await openHome(page, WELL_STOCKED, {});

		await expect(getPart(page, 'Liked')).toContainText(
			'Like a cocktail on its page to keep it here.',
		);
	});

	test('Disliked says how to fill it', async ({ page }) => {
		await openHome(page, WELL_STOCKED, {});

		await expect(getPart(page, 'Disliked')).toContainText(
			'Dislike a cocktail on its page to keep it out of your results.',
		);
	});

	test('You like waits for a like', async ({ page }) => {
		await openHome(page, WELL_STOCKED, {});

		await expect(getPart(page, 'You like')).toContainText(
			'Like cocktails to see the tags they share.',
		);
	});

	test('You avoid waits for a dislike', async ({ page }) => {
		await openHome(page, WELL_STOCKED, {});

		await expect(getPart(page, 'You avoid')).toContainText(
			'Dislike cocktails to see the tags they share.',
		);
	});

	test('Preferred strength waits for a like', async ({ page }) => {
		await openHome(page, WELL_STOCKED, {});

		await expect(getPart(page, 'Preferred strength')).toContainText(
			'Like cocktails to see how strong you like them.',
		);
	});
});

test('with an empty shelf, shows none of the three cards', async ({ page }) => {
	await openHome(page, [], RATINGS);

	await expect(
		page.getByRole('heading', {
			name: 'Your shelf is empty',
		}),
	).toBeVisible();

	await expect(
		page.getByRole('region', {
			name: /^(Likes|Your taste|Your bar in numbers)$/,
		}),
	).toHaveCount(0);
});

test.describe('in German', () => {
	test('names the tags in German, in the same order', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS, '/de');

		await expect(getPart(page, 'Magst du').getByRole('listitem')).toHaveText([
			/^Bitter\b/,
			/^Trocken\b/,
			/^Negroni\b/,
			/^Old Fashioned\b/,
			/^Sauer\b/,
		]);
	});

	test('writes the availability the German way', async ({ page }) => {
		await openHome(page, WELL_STOCKED, RATINGS, '/de');

		await expect(getPart(page, 'Verfügbarkeit')).toContainText('1,9 %');
	});
});

test.describe('layout', () => {
	// The card grid holds three columns here, and four at WIDE.
	const THREE_COLUMNS = {
		width: 1100,
		height: 900,
	};

	async function getWidth(page: Page, part: string) {
		return (await getPart(page, part).boundingBox())?.width ?? Number.NaN;
	}

	async function getTop(page: Page, part: string) {
		return (await getPart(page, part).boundingBox())?.y ?? Number.NaN;
	}

	async function getTasteToLikesWidth(page: Page) {
		return (await getWidth(page, 'Your taste')) / (await getWidth(page, 'Likes'));
	}

	test('Your taste spans two columns when the grid has four, its tags side by side', async ({
		page,
	}) => {
		await page.setViewportSize(WIDE);
		await openHome(page, WELL_STOCKED, RATINGS);

		await expect.poll(() => getTasteToLikesWidth(page)).toBeGreaterThan(2);

		await expect
			.poll(async () => (await getTop(page, 'You like')) - (await getTop(page, 'You avoid')))
			.toBeCloseTo(0);
	});

	test('Your taste goes back to one column as the window narrows', async ({ page }) => {
		await page.setViewportSize(WIDE);
		await openHome(page, WELL_STOCKED, RATINGS);
		await expect.poll(() => getTasteToLikesWidth(page)).toBeGreaterThan(2);

		await page.setViewportSize(THREE_COLUMNS);

		await expect.poll(() => getTasteToLikesWidth(page)).toBeCloseTo(1);
	});

	async function getShelfTopToNumbersBottom(page: Page) {
		const numbers = await getPart(page, 'Your bar in numbers').boundingBox();
		const shelf = await getList(page, /^On my shelf\b/).boundingBox();

		return (shelf?.y ?? Number.NaN) - (numbers?.y ?? Number.NaN) - (numbers?.height ?? Number.NaN);
	}

	test('On my shelf sits beside Your bar in numbers when the grid has four columns', async ({
		page,
	}) => {
		await page.setViewportSize(WIDE);
		await openHome(page, WELL_STOCKED, RATINGS);
		await expect(getList(page, /^On my shelf\b/)).toBeVisible();

		await expect.poll(() => getShelfTopToNumbersBottom(page)).toBeLessThan(0);
	});

	test('On my shelf sits beside Your bar in numbers when the grid has three columns', async ({
		page,
	}) => {
		await page.setViewportSize(THREE_COLUMNS);
		await openHome(page, WELL_STOCKED, RATINGS);
		await expect(getList(page, /^On my shelf\b/)).toBeVisible();

		await expect.poll(() => getShelfTopToNumbersBottom(page)).toBeLessThan(0);
	});
});
