/* A user opens a bottle's own page, from its row on /shelf or from a recipe
   row, and sees the cocktails with it, what buying it would make ready (with
   Add), and its stand-ins both ways: what it also counts as and what can
   replace it. In German at /de/ingredient/<id>. */

import { expect, test, type Locator, type Page } from '@playwright/test';
import { getCard, getList, PHONE, PHOTO_HOST, WELL_STOCKED, WIDE } from '#e2e/cocktail-page.ts';
import { readSavedShelf, stockRatings, stockShelf } from '#e2e/browser-storage.ts';

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

async function openIngredient(page: Page, ingredientId: string, shelf: string[] = []) {
	if (shelf.length > 0) await stockShelf(page, shelf);

	await page.goto(`/ingredient/${ingredientId}`);
}

function getName(page: Page, name: string) {
	return page.getByRole('heading', {
		level: 1,
		name,
		exact: true,
	});
}

function getCocktailsWith(page: Page, name: string) {
	return getList(page, new RegExp(`^Cocktails with ${name}$`));
}

function getCardNames(page: Page, name: string) {
	return getCocktailsWith(page, name).getByRole('heading', {
		level: 3,
	});
}

function getSeeAll(page: Page, name: string | RegExp) {
	return page.getByRole('link', {
		name,
	});
}

/** The page's own buying part, apart from the Add chips on its cocktail cards. */
function getBuying(page: Page) {
	return getList(page, /^Buying it$/);
}

function getAdd(page: Page, name: string) {
	return getBuying(page).getByRole('button', {
		name,
		exact: true,
	});
}

function getStandInList(page: Page, title: 'Also counts as' | 'Can be replaced by') {
	return getList(page, new RegExp(`^${title}$`));
}

function getStandIns(page: Page, title: 'Also counts as' | 'Can be replaced by') {
	return getStandInList(page, title).getByRole('link');
}

/** A link named exactly for the ingredient, as on a /shelf row, a recipe row or a stand-in list. */
function getIngredientLink(scope: Page | Locator, name: string) {
	return scope.getByRole('link', {
		name,
		exact: true,
	});
}

test.describe('the page', () => {
	test('is named for the ingredient', async ({ page }) => {
		await openIngredient(page, 'cola');

		await expect(getName(page, 'Cola')).toBeVisible();
	});

	test('an unknown address says the ingredient is not found', async ({ page }) => {
		await openIngredient(page, 'no-such-bottle');

		await expect(getName(page, 'Ingredient not found')).toBeVisible();
	});

	test('speaks German at /de/ingredient', async ({ page }) => {
		await page.goto('/de/ingredient/lime-juice');

		await expect(getName(page, 'Limettensaft')).toBeVisible();
	});
});

test.describe('the cocktails with it', () => {
	test('come ones you can mix first', async ({ page }) => {
		// Cuba Libre is ready; alphabetical order would put Batanga first.
		await openIngredient(page, 'cola', [...WELL_STOCKED, 'cola']);

		await expect(getCardNames(page, 'Cola').first()).toHaveText('Cuba Libre');
	});

	test('fill one row, so a phone shows one', async ({ page }) => {
		await page.setViewportSize(PHONE);
		await openIngredient(page, 'cola');
		await expect(getCardNames(page, 'Cola').first()).toBeVisible();

		await expect(getCardNames(page, 'Cola')).toHaveCount(1);
	});

	test('fill one row, so the full width shows four', async ({ page }) => {
		await page.setViewportSize(WIDE);
		await openIngredient(page, 'cola');
		await expect(getCardNames(page, 'Cola').first()).toBeVisible();

		await expect(getCardNames(page, 'Cola')).toHaveCount(4);
	});

	test('See all opens them on /cocktails', async ({ page }) => {
		await openIngredient(page, 'cola');
		await expect(getSeeAll(page, 'See all 5')).toBeVisible();

		await getSeeAll(page, 'See all 5').click();

		await expect(page).toHaveURL(/\/cocktails\?with=cola$/);
	});

	test('See all lists them on /cocktails, even with an empty shelf', async ({ page }) => {
		await openIngredient(page, 'cola');
		await expect(getSeeAll(page, 'See all 5')).toBeVisible();

		await getSeeAll(page, 'See all 5').click();

		await expect(getCard(page, 'Cuba Libre')).toBeVisible();
	});

	test('count the cocktails that ask for a kind of it', async ({ page }) => {
		// Two recipes name Tequila itself; 72 more ask for Blanco, Reposado and the rest.
		await openIngredient(page, 'tequila');

		await expect(getSeeAll(page, 'See all 74')).toBeVisible();
	});

	test('need no See all when one row holds them all', async ({ page }) => {
		await openIngredient(page, 'olive-brine');

		await expect(
			getCard(page, 'Dirty Martini', getCocktailsWith(page, 'Olive brine')),
		).toBeVisible();

		await expect(getSeeAll(page, /^See all\b/)).toHaveCount(0);
	});

	test('count the ones you dislike', async ({ page }) => {
		await page.setViewportSize(PHONE);
		await stockShelf(page, WELL_STOCKED);

		await stockRatings(page, {
			'cuba-libre': 'dislike',
		});

		await openIngredient(page, 'cola');

		await expect(getSeeAll(page, 'See all 5')).toBeVisible();
	});

	test('when no recipe uses it, says so', async ({ page }) => {
		// Añejo fills a line that asks for Tequila, but no recipe asks for Añejo.
		await openIngredient(page, 'tequila-anejo');

		await expect(page.getByText('No cocktail uses it.')).toBeVisible();
	});
});

test.describe('buying it', () => {
	test('lists the cocktails it would make ready', async ({ page }) => {
		await openIngredient(page, 'cola', WELL_STOCKED);

		await expect(getBuying(page).getByRole('link')).toHaveText(['Cuba Libre']);
	});

	test('says when it would make none ready', async ({ page }) => {
		await openIngredient(page, 'tequila', WELL_STOCKED);

		await expect(getBuying(page).getByText('Makes no cocktail ready yet.')).toBeVisible();
	});

	test('Add puts it on your shelf', async ({ page }) => {
		await openIngredient(page, 'cola', WELL_STOCKED);
		await expect(getAdd(page, 'Add Cola to your shelf')).toBeVisible();

		await getAdd(page, 'Add Cola to your shelf').click();

		await expect.poll(() => readSavedShelf(page)).toContain('cola');
	});

	test('double-clicking Add stays on the page', async ({ page }) => {
		await openIngredient(page, 'cointreau', ['vodka']);
		await expect(getAdd(page, 'Add Cointreau to your shelf')).toBeVisible();

		// The buying part leaves, and a link to a stand-in moves up under the pointer.
		await getAdd(page, 'Add Cointreau to your shelf').dblclick();

		await expect(getBuying(page)).toHaveCount(0);
		await expect.poll(() => readSavedShelf(page)).toEqual(['cointreau', 'vodka']);
		await expect(getName(page, 'Cointreau')).toBeVisible();
	});

	test('Undo takes it off the shelf again', async ({ page }) => {
		await openIngredient(page, 'cola', WELL_STOCKED);
		await expect(getAdd(page, 'Add Cola to your shelf')).toBeVisible();
		await getAdd(page, 'Add Cola to your shelf').click();
		await expect.poll(() => readSavedShelf(page)).toContain('cola');

		await page
			.getByRole('button', {
				name: 'Undo',
			})
			.click();

		await expect.poll(() => readSavedShelf(page)).not.toContain('cola');
	});

	test('a first visit, with an empty shelf, offers Add', async ({ page }) => {
		await openIngredient(page, 'cola');

		await expect(getAdd(page, 'Add Cola to your shelf')).toBeVisible();
	});

	test('a bottle on your shelf says so', async ({ page }) => {
		await openIngredient(page, 'gin', WELL_STOCKED);

		await expect(
			page.getByText('On your shelf', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('a bottle on your shelf has no buying part', async ({ page }) => {
		await openIngredient(page, 'gin', WELL_STOCKED);

		await expect(
			page.getByText('On your shelf', {
				exact: true,
			}),
		).toBeVisible();

		await expect(getBuying(page)).toHaveCount(0);
	});

	test('what /shelf cannot tick has no buying part', async ({ page }) => {
		// Ouzo fills no recipe line, so /shelf lists it without a checkbox.
		await openIngredient(page, 'ouzo');
		await expect(getName(page, 'Ouzo')).toBeVisible();

		await expect(getBuying(page)).toHaveCount(0);
	});
});

test.describe('its stand-ins', () => {
	test('lists what it also counts as', async ({ page }) => {
		// Its kind, and its group mate; Spirits, which no recipe asks for, stays out.
		await openIngredient(page, 'tequila-blanco');

		await expect(getStandIns(page, 'Also counts as')).toHaveText(['Tequila', 'Tequila Reposado']);
	});

	test('lists what can replace it', async ({ page }) => {
		// A variant fills its kind, never the reverse: Tequila can't replace Blanco.
		await openIngredient(page, 'tequila-blanco');

		await expect(getStandIns(page, 'Can be replaced by')).toHaveText(['Tequila Reposado']);
	});

	test('lists a variant no recipe names among what can replace it', async ({ page }) => {
		// No recipe asks for Añejo or Extra Añejo, but either fills a line that asks for Tequila.
		await openIngredient(page, 'tequila');

		await expect(getStandIns(page, 'Can be replaced by')).toHaveText([
			'Tequila Añejo',
			'Tequila Blanco',
			'Tequila Extra Añejo',
			'Tequila Reposado',
		]);
	});

	test('a juice can be replaced by its fruit', async ({ page }) => {
		await openIngredient(page, 'lime-juice');

		await expect(getStandIns(page, 'Can be replaced by')).toHaveText(['Lime']);
	});

	test('hides a list that would be empty', async ({ page }) => {
		await openIngredient(page, 'tequila-anejo');
		await expect(getStandIns(page, 'Also counts as')).toHaveText(['Tequila']);

		await expect(getStandInList(page, 'Can be replaced by')).toHaveCount(0);
	});

	test('a stand-in opens its own page', async ({ page }) => {
		await openIngredient(page, 'tequila-blanco');
		const tequila = getIngredientLink(getStandInList(page, 'Also counts as'), 'Tequila');
		await expect(tequila).toBeVisible();

		await tequila.click();

		await expect(getName(page, 'Tequila')).toBeVisible();
	});
});

test.describe('links in', () => {
	test('a /shelf row opens its page', async ({ page }) => {
		await page.goto('/shelf');
		await expect(getIngredientLink(page, 'Cola')).toBeVisible();

		await getIngredientLink(page, 'Cola').click();

		await expect(page).toHaveURL(/\/ingredient\/cola$/);
	});

	test('opening a bottle from /shelf leaves it unticked', async ({ page }) => {
		await page.goto('/shelf');
		await expect(getIngredientLink(page, 'Cola')).toBeVisible();

		await getIngredientLink(page, 'Cola').click();

		await expect(getAdd(page, 'Add Cola to your shelf')).toBeVisible();
	});

	test("clicking a bottle's name on /shelf still ticks it", async ({ page }) => {
		await page.goto('/shelf');

		await page
			.getByText('Cola', {
				exact: true,
			})
			.click();

		await expect(
			page.getByRole('checkbox', {
				name: /^Cola\b/,
			}),
		).toBeChecked();
	});

	test('a recipe row opens its page', async ({ page }) => {
		await page.goto('/cocktail/cuba-libre');
		await expect(getIngredientLink(page, 'Cola')).toBeVisible();

		await getIngredientLink(page, 'Cola').click();

		await expect(page).toHaveURL(/\/ingredient\/cola$/);
	});
});
