/* A user opens a cocktail from its card on /cocktails and reads the whole
   recipe: its glass, method, strength, taste and tags, the photo with its credit,
   whether the shelf makes it, and for every ingredient what fills it (the
   bottle itself, a stand-in, or nothing yet), with one click to add what is
   missing and Undo to take it back. Then the garnish, the steps and the story
   behind it. In German at /de/cocktail/<id>. */

import { expect, test, type Page } from '@playwright/test';
import {
	getCard,
	getCocktailHeader,
	getRow,
	getSearchBox,
	openCocktail,
	openCocktails,
	PHOTO_HOST,
	PIXEL,
	rate,
} from '#e2e/cocktail-page.ts';
import { readSavedRatings, readSavedShelf, stockShelf } from '#e2e/browser-storage.ts';

// Makes Gimlet, ready.
const READY_GIMLET = ['gin', 'lime-juice', 'simple-syrup'];
// Gimlet is missing Simple Syrup.
const GIN_AND_LIME = ['gin', 'lime-juice'];
const READY_MARGARITA = ['tequila-blanco', 'triple-sec', 'lime-juice'];
const MARGARITA_WITHOUT_LIME = ['tequila-blanco', 'triple-sec'];
// Every Margarita line filled by something other than the bottle it names.
const MARGARITA_STAND_INS = ['tequila-reposado', 'cointreau', 'lime'];

function getName(page: Page, name: string) {
	return page.getByRole('heading', {
		level: 1,
		name,
	});
}

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

test.describe('from /cocktails', () => {
	test('a card’s name opens the cocktail’s page', async ({ page }) => {
		await openCocktails(page, READY_GIMLET);

		await getCard(page, 'Gimlet')
			.getByRole('link', {
				name: 'Gimlet',
			})
			.click();

		await expect(page).toHaveURL(/\/cocktail\/gimlet$/);
	});

	test('clicking anywhere on a card opens the cocktail’s page', async ({ page }) => {
		await openCocktails(page, READY_GIMLET);

		// The card's top-left corner: neither its name nor a chip.
		await getCard(page, 'Gimlet').click({
			position: {
				x: 8,
				y: 8,
			},
		});

		await expect(page).toHaveURL(/\/cocktail\/gimlet$/);
	});

	test('double-clicking an Add chip stays on /cocktails', async ({ page }) => {
		// Beton is the only search result and is missing only Becherovka: once added,
		// its chip is gone and the second click lands on the card itself.
		await openCocktails(page, ['tonic']);
		await getSearchBox(page).fill('beton');

		await getCard(page, 'Beton')
			.getByRole('button', {
				name: 'Add Becherovka to your shelf',
			})
			.dblclick();

		await expect.poll(() => readSavedShelf(page)).toContain('becherovka');

		await expect(page).toHaveURL(/\/cocktails\?q=beton$/);
	});

	test('double-clicking an Add chip on a card adds only that bottle', async ({ page }) => {
		// Beton is the only search result; the chip beside the added one slides into its place.
		await openCocktails(page, ['gin']);
		await getSearchBox(page).fill('beton');
		const card = getCard(page, 'Beton');

		await card
			.getByRole('button', {
				name: 'Add Tonic to your shelf',
			})
			.dblclick();

		await expect(
			card.getByRole('button', {
				name: /^Add .+ to your shelf$/,
			}),
		).toHaveCount(1);

		await expect.poll(() => readSavedShelf(page)).toEqual(['gin', 'tonic']);
	});

	test('in German, a card opens the German page', async ({ page }) => {
		await stockShelf(page, READY_GIMLET);
		await page.goto('/de/cocktails');

		await getCard(page, 'Gimlet')
			.getByRole('link', {
				name: 'Gimlet',
			})
			.click();

		await expect(page).toHaveURL(/\/de\/cocktail\/gimlet$/);
	});

	test('adding from a card stays on /cocktails', async ({ page }) => {
		await openCocktails(page, GIN_AND_LIME);

		await getCard(page, 'Gimlet')
			.getByRole('button', {
				name: 'Add Simple Syrup to your shelf',
			})
			.click();

		await expect.poll(() => readSavedShelf(page)).toContain('simple-syrup');

		await expect(page).toHaveURL(/\/cocktails$/);
	});
});

test.describe('the page', () => {
	test('names the cocktail', async ({ page }) => {
		await page.goto('/cocktail/margarita');

		await expect(getName(page, 'Margarita')).toBeVisible();
	});

	test('keeps Cocktails current in the nav', async ({ page }) => {
		await page.goto('/cocktail/margarita');

		await expect(
			page.getByRole('navigation').getByRole('link', {
				name: /^Cocktails\b/,
			}),
		).toHaveAttribute('aria-current', 'page');
	});

	test('All cocktails leads back to the list', async ({ page }) => {
		await page.goto('/cocktail/margarita');

		await page
			.getByRole('link', {
				name: 'All cocktails',
			})
			.click();

		await expect(page).toHaveURL(/\/cocktails$/);
	});

	test('double-clicking an Add chip in the recipe stays on the page', async ({ page }) => {
		await openCocktail(page, 'negroni', ['gin']);

		const add = page.getByRole('button', {
			name: 'Add Campari to your shelf',
			exact: true,
		});

		await expect(add).toBeVisible();

		// Once added, its chip is gone and the next ingredient's link moves up under the pointer.
		await add.dblclick();

		await expect.poll(() => readSavedShelf(page)).toEqual(['campari', 'gin']);
		// Rated after it, so a page that opens late is caught.
		await rate(page, 'Like');
		await expect.poll(() => readSavedRatings(page)).toEqual(['negroni']);

		await expect(page).toHaveURL(/\/cocktail\/negroni$/);
	});

	test('a cocktail that is not in the catalogue says so', async ({ page }) => {
		await page.goto('/cocktail/no-such-cocktail');

		await expect(getName(page, 'Cocktail not found')).toBeVisible();
	});

	test('a cocktail that is not in the catalogue leads back to the list', async ({ page }) => {
		await page.goto('/cocktail/no-such-cocktail');
		await expect(getName(page, 'Cocktail not found')).toBeVisible();

		await page
			.getByRole('link', {
				name: 'All cocktails',
			})
			.click();

		await expect(page).toHaveURL(/\/cocktails$/);
	});

	test('a page still loading is not called not found', async ({ page }) => {
		await page.addInitScript(() => {
			// A request that never fires: the shelf read never settles.
			IDBFactory.prototype.open = () => ({}) as IDBOpenDBRequest;
		});

		await page.goto('/cocktail/margarita');

		await expect(
			page.getByRole('link', {
				name: 'All cocktails',
			}),
		).toBeVisible();

		await expect(getName(page, 'Cocktail not found')).toHaveCount(0);
	});
});

test.describe('the header', () => {
	test('names the glass', async ({ page }) => {
		await page.goto('/cocktail/negroni');

		await expect(page.getByText(/^Glass\s*Lowball$/)).toBeVisible();
	});

	test('names the method', async ({ page }) => {
		await page.goto('/cocktail/negroni');

		await expect(
			page.getByText('Build', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('gives the strength', async ({ page }) => {
		await page.goto('/cocktail/negroni');

		await expect(
			page.getByText('25%', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('lists the tags', async ({ page }) => {
		await page.goto('/cocktail/negroni');

		await expect(
			page.getByText('The Unforgettables', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('names the tastes', async ({ page }) => {
		await page.goto('/cocktail/negroni');

		await expect(page.getByText(/^Taste\s*Bitter, Herbal$/)).toBeVisible();
	});

	test('leaves out a tag that names a taste', async ({ page }) => {
		await page.goto('/cocktail/negroni');
		await expect(getName(page, 'Negroni')).toBeVisible();

		// Upstream tags Negroni Bitter, which the Taste pill already names.
		await expect(
			page.getByText('Bitter', {
				exact: true,
			}),
		).toHaveCount(0);
	});

	test('a cocktail with no taste names none', async ({ page }) => {
		await page.goto('/cocktail/gimlet');
		await expect(getName(page, 'Gimlet')).toBeVisible();

		await expect(page.getByText(/^Taste\b/)).toHaveCount(0);
	});

	test('a cocktail with no glass names none', async ({ page }) => {
		await page.goto('/cocktail/maria-mole');
		await expect(getName(page, 'Maria Mole')).toBeVisible();

		await expect(page.getByText(/^Glass\b/)).toHaveCount(0);
	});
});

test.describe('the photo', () => {
	test('shows the cocktail’s photo', async ({ page }) => {
		await page.route(PHOTO_HOST, (route) =>
			route.fulfill({
				contentType: 'image/png',
				body: PIXEL,
			}),
		);

		await page.goto('/cocktail/margarita');

		await expect(page.locator('img[src$="/cocktails/margarita/margarita.webp"]')).toBeVisible();
	});

	test('credits the photo', async ({ page }) => {
		await page.goto('/cocktail/margarita');

		await expect(page.getByText('© Punch')).toBeVisible();
	});

	test('a photo that cannot load shows no broken image', async ({ page }) => {
		await page.goto('/cocktail/margarita');
		await expect(getName(page, 'Margarita')).toBeVisible();

		await expect(page.getByRole('main').locator('img')).toHaveCount(0);
	});

	test('a cocktail with no photo credits nobody', async ({ page }) => {
		await page.goto('/cocktail/snowball');
		await expect(getName(page, 'Snowball')).toBeVisible();

		await expect(page.getByRole('main').getByText('©')).toHaveCount(0);
	});
});

/* The cocktail page says whether your shelf makes the drink in a small pill,
   "Ready" or "2 missing", first in the header's row of pills. */
test.describe('whether the shelf makes it', () => {
	function getPill(page: Page, text: string) {
		return getCocktailHeader(page, 'Margarita').getByText(text, {
			exact: true,
		});
	}

	test('with everything on the shelf, the header says Ready', async ({ page }) => {
		await openCocktail(page, 'margarita', READY_MARGARITA);

		await expect(getPill(page, 'Ready')).toBeVisible();
	});

	test('with one ingredient missing, the header says 1 missing', async ({ page }) => {
		await openCocktail(page, 'margarita', MARGARITA_WITHOUT_LIME);

		await expect(getPill(page, '1 missing')).toBeVisible();
	});

	test('an optional line does not count as missing', async ({ page }) => {
		await openCocktail(page, 'margarita', ['tequila-blanco']);

		await expect(getPill(page, '2 missing')).toBeVisible();
	});

	test('the pill comes first, before the glass', async ({ page }) => {
		await openCocktail(page, 'margarita', READY_MARGARITA);

		await expect(
			getCocktailHeader(page, 'Margarita')
				.getByText(/^(Ready|Glass)$/)
				.first(),
		).toHaveText('Ready');
	});
});

test.describe('each ingredient says what fills it', () => {
	test('a bottle you own is on your shelf', async ({ page }) => {
		await openCocktail(page, 'margarita', READY_MARGARITA);

		await expect(getRow(page, 'Tequila Blanco')).toContainText('On your shelf');
	});

	test('a bottle you lack is missing', async ({ page }) => {
		await openCocktail(page, 'margarita', MARGARITA_WITHOUT_LIME);

		await expect(getRow(page, 'Lime juice')).toContainText('Missing');
	});

	test('a bottle from its swap group stands in', async ({ page }) => {
		await openCocktail(page, 'margarita', MARGARITA_STAND_INS);

		await expect(getRow(page, 'Tequila Blanco')).toContainText(
			'Tequila Reposado instead of Tequila Blanco',
		);
	});

	test('a juice comes from its fruit', async ({ page }) => {
		await openCocktail(page, 'margarita', MARGARITA_STAND_INS);

		await expect(getRow(page, 'Lime juice')).toContainText('Lime juice from Lime');
	});

	test('a substitute the recipe allows stands in', async ({ page }) => {
		await openCocktail(page, 'caipirinha', ['vodka', 'lime', 'sugar']);

		await expect(getRow(page, 'Cachaça')).toContainText('Vodka instead, which the recipe allows');
	});

	test('names the substitutes the recipe allows', async ({ page }) => {
		await page.goto('/cocktail/caipirinha');

		await expect(getRow(page, 'Cachaça')).toContainText(
			'The recipe also allows Vodka, Rhum agricole',
		);
	});

	test('an optional line never counts as missing', async ({ page }) => {
		await page.goto('/cocktail/margarita');

		await expect(getRow(page, 'Agave Syrup')).toContainText('Optional · never counts as missing');
	});

	test('an optional line offers no Add', async ({ page }) => {
		await page.goto('/cocktail/margarita');
		await expect(getRow(page, 'Agave Syrup')).toBeVisible();

		await expect(getRow(page, 'Agave Syrup').getByRole('button')).toHaveCount(0);
	});

	test('water is always on hand', async ({ page }) => {
		await page.goto('/cocktail/hot-toddy');

		await expect(getRow(page, 'Water')).toContainText('Always on hand');
	});

	test('water offers no Add', async ({ page }) => {
		await page.goto('/cocktail/hot-toddy');
		await expect(getRow(page, 'Water')).toBeVisible();

		await expect(getRow(page, 'Water').getByRole('button')).toHaveCount(0);
	});

	test('shows the recipe’s note on the line', async ({ page }) => {
		await page.goto('/cocktail/aspen-crud');

		await expect(getRow(page, 'Bourbon Whiskey')).toContainText('preferably Buffalo Trace');
	});
});

test.describe('amounts', () => {
	for (const [cocktailId, ingredient, amount] of [
		['margarita', 'Tequila Blanco', '60 ml'],
		['margarita', 'Triple Sec', '22.5 ml'],
		['gin-basil-smash', 'Basil', '10 leaves'],
		['adonis', 'Orange bitters', '2 dashes'],
		['wray-and-ting', 'Ting', '120–150 ml'],
	] as const) {
		test(`${ingredient} in ${cocktailId} reads “${amount}”`, async ({ page }) => {
			await page.goto(`/cocktail/${cocktailId}`);

			await expect(getRow(page, ingredient)).toContainText(amount);
		});
	}

	test('one barspoon stays singular', async ({ page }) => {
		await page.goto('/cocktail/margarita');

		await expect(getRow(page, 'Agave Syrup')).toContainText(/\b1 barspoon(?!s)/);
	});

	test('a top-up reads “Top up”, with no number', async ({ page }) => {
		await page.goto('/cocktail/americano');

		await expect(getRow(page, 'Club soda')).toContainText(/Club soda\s*Top up/);
	});
});

test.describe('adding a missing ingredient from the page', () => {
	async function addLimeJuice(page: Page) {
		await openCocktail(page, 'margarita', MARGARITA_WITHOUT_LIME);

		await getRow(page, 'Lime juice')
			.getByRole('button', {
				name: 'Add Lime juice to your shelf',
			})
			.click();
	}

	test('puts it on your shelf', async ({ page }) => {
		await addLimeJuice(page);

		await expect.poll(() => readSavedShelf(page)).toContain('lime-juice');
	});

	test('its line then says it is on your shelf', async ({ page }) => {
		await addLimeJuice(page);

		await expect(getRow(page, 'Lime juice')).toContainText('On your shelf');
	});

	test('the cocktail is then ready', async ({ page }) => {
		await addLimeJuice(page);

		await expect(
			getCocktailHeader(page, 'Margarita').getByText('Ready', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('Undo takes it off the shelf again', async ({ page }) => {
		await addLimeJuice(page);
		await expect.poll(() => readSavedShelf(page)).toContain('lime-juice');

		await page
			.getByRole('button', {
				name: 'Undo',
			})
			.click();

		await expect.poll(() => readSavedShelf(page)).not.toContain('lime-juice');
	});
});

test.describe('the recipe', () => {
	test('names the garnish', async ({ page }) => {
		await page.goto('/cocktail/margarita');

		await expect(page.getByText(/^Garnish\s*Half salt rim \(Optional\)$/)).toBeVisible();
	});

	test('a cocktail with no garnish names none', async ({ page }) => {
		await page.goto('/cocktail/ferrari');
		await expect(getName(page, 'Ferrari')).toBeVisible();

		await expect(page.getByText(/^Garnish\b/)).toHaveCount(0);
	});

	test('lists the steps, one per line', async ({ page }) => {
		await page.goto('/cocktail/margarita');

		await expect(
			page
				.getByRole('region', {
					name: 'Instructions',
				})
				.getByRole('listitem'),
		).toHaveText([
			'Add all ingredients into a shaker with ice.',
			'Shake and strain into a chilled cocktail glass',
		]);
	});

	test('a long story opens with Read more', async ({ page }) => {
		await page.goto('/cocktail/margarita');

		await page
			.getByRole('button', {
				name: 'Read more',
			})
			.click();

		await expect(
			page.getByRole('button', {
				name: 'Show less',
			}),
		).toBeVisible();
	});

	test('a short story needs no Read more', async ({ page }) => {
		await page.goto('/cocktail/beton');

		await expect(
			page.getByRole('heading', {
				name: 'About',
			}),
		).toBeVisible();

		await expect(
			page.getByRole('button', {
				name: 'Read more',
			}),
		).toHaveCount(0);
	});

	test('a cocktail with no story has no About', async ({ page }) => {
		await page.goto('/cocktail/mimosa');
		await expect(getName(page, 'Mimosa')).toBeVisible();

		await expect(
			page.getByRole('heading', {
				name: 'About',
			}),
		).toHaveCount(0);
	});
});

test.describe('in German', () => {
	test('the page speaks German', async ({ page }) => {
		await page.goto('/de/cocktail/margarita');

		await expect(
			page.getByRole('heading', {
				name: 'Zutaten',
			}),
		).toBeVisible();
	});

	test('names the ingredients in German', async ({ page }) => {
		await page.goto('/de/cocktail/margarita');

		await expect(
			page.getByText('Limettensaft', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('writes decimals with a comma', async ({ page }) => {
		await page.goto('/de/cocktail/margarita');

		await expect(getRow(page, 'Triple Sec')).toContainText('22,5 ml');
	});

	test('pluralises units in German', async ({ page }) => {
		await page.goto('/de/cocktail/gin-basil-smash');

		await expect(getRow(page, 'Basilikum')).toContainText('10 Blätter');
	});

	test('keeps the steps in English', async ({ page }) => {
		await page.goto('/de/cocktail/margarita');

		await expect(page.getByText('Add all ingredients into a shaker with ice.')).toBeVisible();
	});

	test('Alle Cocktails leads back to the German list', async ({ page }) => {
		await page.goto('/de/cocktail/margarita');

		await page
			.getByRole('link', {
				name: 'Alle Cocktails',
			})
			.click();

		await expect(page).toHaveURL(/\/de\/cocktails$/);
	});
});
