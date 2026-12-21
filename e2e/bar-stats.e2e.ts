/* On the home page, below Buy next, a user sees the cocktails they like and
   dislike, what their likes say about their taste (the tags they share most,
   how strong they like them), and their bar in numbers: how much of every
   cocktail they can mix, the totals, and the five bottles their ready
   cocktails use most. */

import { expect, test, type Page } from '@playwright/test';
import { getList, openCocktail, PHOTO_HOST, rate, WELL_STOCKED, WIDE } from '#e2e/cocktail-page.ts';
import { stockRatings, stockShelf } from '#e2e/browser-storage.ts';

// WELL_STOCKED makes 15, Gin & Tonic, the one disliked cocktail among them,
// counted. Tags past the six list tags, and strength:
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

/** Inside Your bar in numbers, so a card of its own fails every test that uses this. */
function getBusiestBottles(page: Page, card = 'Your bar in numbers', part = 'Busiest bottles') {
	return getPart(page, card).getByRole('region', {
		name: part,
		exact: true,
	});
}

test('shows your likes, your taste and your bar in numbers', async ({ page }) => {
	await openHome(page, WELL_STOCKED, RATINGS);

	const liked = getPart(page, 'Liked');
	const disliked = getPart(page, 'Disliked');
	const strength = getPart(page, 'Preferred strength');

	await expect
		.soft(liked.getByRole('link'))
		.toHaveText([
			'Americano',
			'Daiquiri',
			'Gimlet',
			'Martini',
			'Negroni',
			'Old Fashioned',
			'Shirley Temple',
		]);

	await expect
		.soft(
			liked.getByRole('listitem').filter({
				hasText: 'Americano',
			}),
		)
		.toContainText('1 missing');

	await expect
		.soft(disliked.getByRole('link'))
		.toHaveText(['Gin & Tonic', 'Gin Blossom', 'Zombie']);

	await expect
		.soft(
			disliked.getByRole('link', {
				name: 'Zombie',
			}),
		)
		.toHaveAttribute('href', /\/cocktail\/zombie$/);

	// Virgin ties with four others at one and loses on its name.
	await expect
		.soft(getPart(page, 'You like').getByRole('listitem'))
		.toHaveText([/^Bitter\s*×2$/, /^Dry\b/, /^Negroni\b/, /^Old Fashioned\b/, /^Sour\b/]);

	await expect
		.soft(getPart(page, 'You avoid').getByRole('listitem'))
		.toHaveText([/^Summer\b/, /^Tiki\b/]);

	// 19% is past weak's 13 and within medium's 20.
	await expect.soft(strength).toContainText('19%');
	await expect.soft(strength).toContainText('average of your liked cocktails · Medium');

	// Shirley Temple, non-alcoholic, counts as weak.
	await expect
		.soft(strength.getByRole('listitem'))
		.toHaveText([/^Weak\s*28\.6%$/, /^Medium\s*14\.3%$/, /^Strong\s*57\.1%$/]);

	await expect
		.soft(getPart(page, 'Availability'))
		.toHaveText(/15 of 800 cocktails ready now.*1\.9%/);

	await expect
		.soft(getPart(page, 'Your bar in numbers'))
		.toContainText(/Cocktails\s*800\s*Bottles\s*11\s*Liked\s*7\s*Disliked\s*3/);

	await expect
		.soft(getBusiestBottles(page))
		.toContainText('How many of your 15 ready cocktails each one goes into.');

	// Gin & Tonic is ready and disliked: left out, Gin would read 10.
	await expect
		.soft(getBusiestBottles(page).getByRole('listitem'))
		.toHaveText([
			/^Gin\s*11$/,
			/^Simple Syrup\s*\d+$/,
			/^Angostura aromatic bitters\s*\d+$/,
			/^Campari\s*\d+$/,
			/^Sweet Vermouth\s*\d+$/,
		]);
});

// Gin and Tonic make only Gin & Tonic.
test('liking your one ready cocktail on its page lists it, and the list opens it', async ({
	page,
}) => {
	await openCocktail(page, 'gin-tonic', ['gin', 'tonic']);
	await rate(page, 'Like');

	await page
		.getByRole('link', {
			name: 'Home',
			exact: true,
		})
		.click();

	const liked = getPart(page, 'Liked').getByRole('link');

	await expect(liked).toHaveText(['Gin & Tonic']);

	await expect
		.soft(getBusiestBottles(page))
		.toContainText('The bottles your one ready cocktail uses.');

	await liked.click();

	await expect(page).toHaveURL(/\/cocktail\/gin-tonic$/);
});

// Tonic alone makes nothing.
test('with nothing rated and nothing ready, each part says how to fill it', async ({ page }) => {
	await openHome(page, ['tonic'], {});

	for (const [part, hint] of [
		['Liked', 'Like a cocktail on its page to keep it here.'],
		['Disliked', 'Dislike a cocktail on its page to mark it with a thumbs down wherever it shows.'],
		['You like', 'Like cocktails to see the tags they share.'],
		['You avoid', 'Dislike cocktails to see the tags they share.'],
		['Preferred strength', 'Like cocktails to see how strong you like them.'],
		['Busiest bottles', 'Once a cocktail is ready, the bottles it uses show here.'],
	]) {
		await expect.soft(getPart(page, part)).toContainText(hint);
	}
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

test('in German, names the tags in the same order, the bottles and the share', async ({ page }) => {
	await openHome(page, WELL_STOCKED, RATINGS, '/de');

	await expect
		.soft(getPart(page, 'Magst du').getByRole('listitem'))
		.toHaveText([/^Bitter\b/, /^Trocken\b/, /^Negroni\b/, /^Old Fashioned\b/, /^Sauer\b/]);

	await expect.soft(getPart(page, 'Verfügbarkeit')).toContainText('1,9 %');

	await expect
		.soft(
			getBusiestBottles(page, 'Deine Bar in Zahlen', 'Meistgenutzte Flaschen').getByRole(
				'listitem',
			),
		)
		.toHaveText([
			/^Gin\s*\d+$/,
			/^Zuckersirup\s*\d+$/,
			/^Angostura Aromatic Bitters\s*\d+$/,
			/^Campari\s*\d+$/,
			/^Süßer Wermut\s*\d+$/,
		]);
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

	async function getShelfTopToNumbersBottom(page: Page) {
		const numbers = await getPart(page, 'Your bar in numbers').boundingBox();
		const shelf = await getList(page, /^On my shelf\b/).boundingBox();

		return (shelf?.y ?? Number.NaN) - (numbers?.y ?? Number.NaN) - (numbers?.height ?? Number.NaN);
	}

	test('lays the cards out on four columns, then on three', async ({ page }) => {
		await page.setViewportSize(WIDE);
		await openHome(page, WELL_STOCKED, RATINGS);
		await expect(getList(page, /^On my shelf\b/)).toBeVisible();

		await expect.soft.poll(() => getTasteToLikesWidth(page)).toBeGreaterThan(2);

		await expect.soft
			.poll(async () => (await getTop(page, 'You like')) - (await getTop(page, 'You avoid')))
			.toBeCloseTo(0);

		await expect.soft.poll(() => getShelfTopToNumbersBottom(page)).toBeLessThan(0);

		await page.setViewportSize(THREE_COLUMNS);

		await expect.soft.poll(() => getTasteToLikesWidth(page)).toBeCloseTo(1);
		await expect.soft.poll(() => getShelfTopToNumbersBottom(page)).toBeLessThan(0);
	});
});
