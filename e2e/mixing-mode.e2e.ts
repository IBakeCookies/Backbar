/* A user mixing a cocktail presses Start mixing on its page and gets the recipe
   full screen, one step at a time in large text, with the amounts for their
   servings under every step and the screen kept on. The last step's I made it
   counts the drink and brings them back to the recipe. */

import { expect, test, type Page } from '@playwright/test';
import { readSavedMadeLog } from '#e2e/browser-storage.ts';
import { getRow, openCocktail, PHONE, PHOTO_HOST } from '#e2e/cocktail-page.ts';

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

/** The full-screen view. The page under it has the same steps, amounts and I made it, so look in here. */
function getMixing(page: Page, name: string) {
	return page.getByRole('dialog', {
		name,
		exact: true,
	});
}

async function startMixing(page: Page, cocktail: string, name = 'Start mixing') {
	const start = page.getByRole('button', {
		name,
		exact: true,
	});

	// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
	await expect(start).toBeVisible();
	await start.click();
	await expect(getMixing(page, cocktail)).toBeVisible();

	return getMixing(page, cocktail);
}

function getServings(page: Page) {
	return page.getByRole('group', {
		name: 'Servings',
		exact: true,
	});
}

/** Daiquiri for two, with Lime for its juice and no Simple Syrup. */
async function openDaiquiriForTwo(page: Page) {
	await openCocktail(page, 'daiquiri', ['light-rum', 'lime']);

	await getServings(page)
		.getByRole('button', {
			name: 'More servings',
		})
		.click();

	await expect(getServings(page)).toHaveText('2 servings');
}

test('double-clicking Next on the step before the last does not log the drink', async ({
	page,
}) => {
	// Beton has two steps, and I made it takes Next's place on the second.
	await page.goto('/cocktail/beton');
	const mixing = await startMixing(page, 'Beton');

	await mixing
		.getByRole('button', {
			name: 'Next',
			exact: true,
		})
		.dblclick();

	await expect(mixing.getByText('Step 2 of 2')).toBeVisible();
	await expect(page.getByText(/^Made once/)).toHaveCount(0);
});

test('two quick presses on Next go two steps', async ({ page }) => {
	await page.goto('/cocktail/daiquiri');
	const mixing = await startMixing(page, 'Daiquiri');

	await mixing
		.getByRole('button', {
			name: 'Next',
			exact: true,
		})
		.dblclick();

	await expect(mixing.getByText('Step 3 of 4')).toBeVisible();
});

test('leads through the recipe step by step, with the amounts, to I made it', async ({ page }) => {
	await openDaiquiriForTwo(page);
	const mixing = await startMixing(page, 'Daiquiri');

	const back = mixing.getByRole('button', {
		name: 'Back',
		exact: true,
	});

	const next = mixing.getByRole('button', {
		name: 'Next',
		exact: true,
	});

	const made = mixing.getByRole('button', {
		name: 'I made it',
		exact: true,
	});

	await expect.soft(mixing.getByText('Step 1 of 4')).toBeVisible();
	await expect.soft(mixing.getByText('In a cocktail shaker add all ingredients.')).toBeVisible();
	await expect.soft(mixing.getByText('Stir well to dissolve the sugar.')).toBeHidden();
	await expect.soft(mixing.getByText('2 servings')).toBeVisible();
	await expect.soft(getRow(page, 'Light Rum', mixing)).toContainText('120 ml');
	// Owned as named, so there is nothing to say of it.
	await expect.soft(getRow(page, 'Light Rum', mixing)).not.toContainText('On your shelf');
	await expect.soft(getRow(page, 'Lime juice', mixing)).toContainText('45 ml');
	await expect.soft(getRow(page, 'Lime juice', mixing)).toContainText('Lime juice from Lime');
	await expect.soft(getRow(page, 'Simple Syrup', mixing)).toContainText('Missing');
	await expect.soft(mixing.getByText('Lime wedge')).toBeVisible();
	await expect.soft(back).toBeDisabled();
	await expect.soft(made).toBeHidden();

	await next.click();

	await expect.soft(mixing.getByText('Step 2 of 4')).toBeVisible();
	await expect.soft(mixing.getByText('Stir well to dissolve the sugar.')).toBeVisible();
	await expect.soft(getRow(page, 'Light Rum', mixing)).toContainText('120 ml');

	await back.click();
	await expect.soft(mixing.getByText('Step 1 of 4')).toBeVisible();

	for (let press = 0; press < 3; press++) await next.click();

	await expect.soft(mixing.getByText('Step 4 of 4')).toBeVisible();
	await expect.soft(mixing.getByText('Strain into chilled cocktail glass.')).toBeVisible();
	await expect.soft(next).toBeHidden();

	await made.click();

	await expect(mixing).toBeHidden();
	await expect.soft(page.getByText('Marked Daiquiri as made')).toBeVisible();
	await expect.soft(getServings(page)).toHaveText('2 servings');

	// One drink made, whatever the servings.
	await expect
		.poll(async () => (await readSavedMadeLog(page)).map((entry) => entry.cocktailId))
		.toEqual(['daiquiri']);
});

test('Close leaves mixing without counting the drink', async ({ page }) => {
	await openDaiquiriForTwo(page);
	const mixing = await startMixing(page, 'Daiquiri');

	await mixing
		.getByRole('button', {
			name: 'Close',
			exact: true,
		})
		.click();

	await expect(mixing).toBeHidden();
	await expect.soft(getServings(page)).toHaveText('2 servings');
	await expect.soft(page.getByText(/^Made (once|\d+ times), last on /)).toHaveCount(0);

	// Closed, mixing is out of the history: Back goes to the page before the recipe.
	await page.goBack();
	await expect(page).toHaveURL(/\/shelf$/);
});

test('Back on a phone closes mixing and keeps the recipe', async ({ page }) => {
	await page.setViewportSize(PHONE);
	await openDaiquiriForTwo(page);
	const mixing = await startMixing(page, 'Daiquiri');

	await mixing
		.getByRole('button', {
			name: 'Next',
			exact: true,
		})
		.click();

	await expect(mixing.getByText('Step 2 of 4')).toBeVisible();

	await page.goBack();

	await expect(mixing).toBeHidden();
	await expect.soft(page).toHaveURL(/\/cocktail\/daiquiri$/);
	await expect.soft(getServings(page)).toHaveText('2 servings');

	await startMixing(page, 'Daiquiri');
	await expect(mixing.getByText('Step 1 of 4')).toBeVisible();
});

test('a recipe in one paragraph is one step, with I made it right there', async ({ page }) => {
	await openCocktail(page, 'negroni', []);
	const mixing = await startMixing(page, 'Negroni');

	await expect.soft(mixing.getByText('Step 1 of 1')).toBeVisible();

	await expect
		.soft(mixing.getByText(/^Pour all ingredients directly into a chilled/))
		.toBeVisible();

	await expect
		.soft(
			mixing.getByRole('button', {
				name: 'Next',
				exact: true,
			}),
		)
		.toBeHidden();

	await expect(
		mixing.getByRole('button', {
			name: 'I made it',
			exact: true,
		}),
	).toBeVisible();
});

test('mixes in German, with the steps as they were written', async ({ page }) => {
	await page.goto('/de/cocktail/daiquiri');
	const mixing = await startMixing(page, 'Daiquiri', 'Losmixen');

	const next = mixing.getByRole('button', {
		name: 'Weiter',
		exact: true,
	});

	await expect.soft(mixing.getByText('Schritt 1 von 4')).toBeVisible();
	await expect.soft(getRow(page, 'Limettensaft', mixing)).toContainText('22,5 ml');

	await expect
		.soft(
			mixing.locator('[lang="en"]', {
				hasText: 'In a cocktail shaker add all ingredients.',
			}),
		)
		.toBeVisible();

	await expect
		.soft(
			mixing.getByRole('button', {
				name: 'Zurück',
				exact: true,
			}),
		)
		.toBeVisible();

	for (let press = 0; press < 3; press++) await next.click();

	await expect(
		mixing.getByRole('button', {
			name: 'Hab ich gemixt',
			exact: true,
		}),
	).toBeVisible();
});

test('on a phone, a long step with many ingredients keeps the buttons on screen', async ({
	page,
}) => {
	await page.setViewportSize(PHONE);
	// Ten ingredients under a first step of 473 characters.
	await openCocktail(page, 'spiced-cranberry-orange-punch', []);
	const mixing = await startMixing(page, 'Spiced Cranberry-Orange Punch');

	const next = mixing.getByRole('button', {
		name: 'Next',
		exact: true,
	});

	const lastRow = mixing.getByRole('listitem').last();

	await expect.soft(next).toBeInViewport({
		ratio: 1,
	});

	await lastRow.scrollIntoViewIfNeeded();
	await expect.soft(lastRow).toBeInViewport();

	await expect(next).toBeInViewport({
		ratio: 1,
	});
});

test('keeps the screen on until you close it', async ({ page }) => {
	// Counts the locks held: headless Chromium has no screen to keep on.
	await page.addInitScript(() => {
		const count = (change: number) => {
			const { dataset } = document.documentElement;
			dataset.locks = String(Number(dataset.locks ?? 0) + change);
		};

		Object.defineProperty(navigator, 'wakeLock', {
			value: {
				request: async () => {
					count(1);

					return Object.assign(new EventTarget(), {
						released: false,
						release: async () => count(-1),
					});
				},
			},
		});
	});

	await openCocktail(page, 'daiquiri', []);
	const mixing = await startMixing(page, 'Daiquiri');

	await expect(page.locator('html')).toHaveAttribute('data-locks', '1');

	await mixing
		.getByRole('button', {
			name: 'Close',
			exact: true,
		})
		.click();

	await expect(page.locator('html')).toHaveAttribute('data-locks', '0');
});
