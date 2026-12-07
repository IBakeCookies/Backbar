/* On /cocktails a user narrows what they see without touching their shelf:
   With these ingredients (a kind also catches its variants), Without those,
   and one strength. Every list and the search results narrow, and a filtered
   list counts what passes out of all it holds. On a phone the filters fold
   behind a Filters button, and the ones set stay in view. In German at
   /de/cocktails. */

import { expect, test, type Page } from '@playwright/test';
import {
	getCard,
	getList,
	getSearchBox,
	openCocktails,
	PHOTO_HOST,
	WELL_STOCKED,
} from '#e2e/cocktail-page.ts';

function getFilters(page: Page) {
	return page.getByRole('complementary', {
		name: 'Filters',
	});
}

/** Types into With or Without and picks the suggestion whose name starts with `name`. */
async function addFilter(page: Page, section: 'With' | 'Without', typed: string, name: string) {
	const filters = getFilters(page);
	const input = filters.getByLabel(`Add an ingredient to “${section}”`);

	// Fails in seconds, not on the fill's 60 s timeout, while the picker is absent.
	await expect(input).toBeVisible();
	await input.fill(typed);

	await filters
		.getByRole('button', {
			name: new RegExp(`^${name}\\b`),
		})
		.click();

	await expect(
		filters.getByRole('button', {
			name: `Remove filter ${name}`,
			exact: true,
		}),
	).toBeVisible();
}

async function pickStrength(page: Page, strength: string) {
	const radio = getFilters(page).getByRole('radio', {
		name: strength,
		exact: true,
	});

	await expect(radio).toBeVisible();
	await radio.check();
}

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

test.describe('With', () => {
	test('keeps the cocktails that use the ingredient', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'With', 'camp', 'Campari');

		// Unfiltered, Negroni is tenth by name, past the six Ready now shows.
		await expect(getCard(page, 'Negroni', getList(page, /^Ready now\b/))).toBeVisible();
	});

	test('drops the cocktails that do not use it', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'With', 'camp', 'Campari');

		await expect(getCard(page, 'Gimlet')).toHaveCount(0);
	});

	test('keeps a cocktail more than 4 ingredients away', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'With', 'kiwi', 'Kiwi');

		// Kiwito is 5 away: cachaça, rhum agricole, kiwi, mint and sugar.
		await expect(
			getCard(page, 'Kiwito', getList(page, /^4\+ ingredients away\b/)).first(),
		).toBeVisible();
	});

	test('also keeps the cocktails that use a variant of it', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'With', 'whiskey', 'Whiskey');

		// Old Fashioned asks for Bourbon Whiskey; unfiltered, it is eleventh by name.
		await expect(getCard(page, 'Old Fashioned', getList(page, /^Ready now\b/))).toBeVisible();
	});

	test('keeps only the cocktails that use every ingredient you add', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'With', 'camp', 'Campari');
		await addFilter(page, 'With', 'gin', 'Gin');

		// Boulevardier has Campari and no gin.
		await expect(getCard(page, 'Boulevardier')).toHaveCount(0);
	});
});

test.describe('Without', () => {
	test('drops the cocktails that use the ingredient', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'Without', 'gin', 'Gin');

		await expect(getCard(page, 'Gimlet')).toHaveCount(0);
	});

	test('keeps the cocktails that do not use it', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'Without', 'gin', 'Gin');

		// Unfiltered, Old Fashioned is eleventh by name, past the six Ready now shows.
		await expect(getCard(page, 'Old Fashioned', getList(page, /^Ready now\b/))).toBeVisible();
	});
});

test.describe('Strength', () => {
	test('keeps the cocktails of that strength', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await pickStrength(page, 'Weak');

		// Unfiltered, Gin & Tonic is seventh by name, past the six Ready now shows.
		await expect(getCard(page, 'Gin & Tonic', getList(page, /^Ready now\b/))).toBeVisible();
	});

	test('drops the cocktails of another strength', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await pickStrength(page, 'Weak');

		await expect(getCard(page, 'Gimlet')).toHaveCount(0);
	});

	test('Any shows every strength again', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await pickStrength(page, 'Weak');
		await expect(getCard(page, 'Gimlet')).toHaveCount(0);

		await pickStrength(page, 'Any');

		await expect(getCard(page, 'Gimlet', getList(page, /^Ready now\b/))).toBeVisible();
	});
});

test.describe('a filtered list', () => {
	test('counts what passes out of all it holds', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'With', 'camp', 'Campari');

		await expect(
			getList(page, /^Ready now\b/).getByRole('heading', {
				level: 2,
			}),
		).toHaveText(/^Ready now\s*4 of 14$/);
	});

	test('with nothing left says so', async ({ page }) => {
		// Nothing this shelf mixes is non-alcoholic.
		await openCocktails(page, WELL_STOCKED);
		await pickStrength(page, 'Non-alcoholic');

		await expect(getList(page, /^Ready now\b/)).toContainText('None with these filters.');
	});

	test('leaves the header counting every cocktail the shelf mixes', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'With', 'camp', 'Campari');

		await expect(
			page.getByRole('heading', {
				level: 1,
			}),
		).toHaveText('You can mix 14 cocktails');
	});

	test('leaves the shelf as it was', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'Without', 'gin', 'Gin');

		await page
			.getByRole('navigation')
			.getByRole('link', {
				name: /^Shelf\b/,
			})
			.click();

		await expect(
			page.getByRole('checkbox', {
				name: /^Gin\b/,
			}),
		).toBeChecked();
	});
});

test.describe('search', () => {
	test('the filters narrow the results, even with an empty shelf', async ({ page }) => {
		await page.goto('/cocktails');
		await getSearchBox(page).fill('gimlet');
		await pickStrength(page, 'Medium');

		await expect(
			page.getByRole('heading', {
				name: /for “gimlet”$/,
			}),
		).toHaveText('1 result for “gimlet”');
	});

	test('says so when the filters leave no result', async ({ page }) => {
		await page.goto('/cocktails');
		await getSearchBox(page).fill('gimlet');
		await pickStrength(page, 'Weak');

		await expect(page.getByText('None with these filters.')).toBeVisible();
	});

	test('under a filter still finds a cocktail far from your shelf', async ({ page }) => {
		await page.goto('/cocktails');
		await getSearchBox(page).fill('zombie');
		await pickStrength(page, 'Strong');

		// Zombie is 9 missing.
		await expect(getCard(page, 'Zombie')).toBeVisible();
	});
});

test.describe('the ingredient picker', () => {
	async function typeIntoWith(page: Page, text: string) {
		const input = getFilters(page).getByLabel('Add an ingredient to “With”');

		await expect(input).toBeVisible();
		await input.fill(text);

		return input;
	}

	test('suggests ingredients as you type', async ({ page }) => {
		await page.goto('/cocktails');
		await typeIntoWith(page, 'camp');

		await expect(
			getFilters(page).getByRole('button', {
				name: /^Campari\b/,
			}),
		).toBeVisible();
	});

	test('Enter adds the top suggestion', async ({ page }) => {
		await page.goto('/cocktails');
		const input = await typeIntoWith(page, 'camp');
		await input.press('Enter');

		await expect(
			getFilters(page).getByRole('button', {
				name: 'Remove filter Campari',
				exact: true,
			}),
		).toBeVisible();
	});

	test('puts a name that starts with what you typed first', async ({ page }) => {
		await page.goto('/cocktails');
		const input = await typeIntoWith(page, 'rum');
		await input.press('Enter');

		// By recipe count alone, Rum comes last of the 10 names holding "rum".
		await expect(
			getFilters(page).getByRole('button', {
				name: 'Remove filter Rum',
				exact: true,
			}),
		).toBeVisible();
	});

	test('suggests six ingredients at most', async ({ page }) => {
		await page.goto('/cocktails');
		await typeIntoWith(page, 'rum');

		// 10 names hold "rum".
		await expect(
			getFilters(page).getByRole('button', {
				name: /rum/i,
			}),
		).toHaveCount(6);
	});

	test('offers a whole kind, such as Spirits', async ({ page }) => {
		await page.goto('/cocktails');
		await typeIntoWith(page, 'spirit');

		await expect(
			getFilters(page).getByRole('button', {
				name: /^Spirits\b/,
			}),
		).toBeVisible();
	});

	test('says when an ingredient has variants', async ({ page }) => {
		await page.goto('/cocktails');
		await typeIntoWith(page, 'whiskey');

		await expect(
			getFilters(page).getByRole('button', {
				name: /^Whiskey\b/,
			}),
		).toContainText('incl. variants');
	});

	test('speaks German at /de/cocktails', async ({ page }) => {
		await page.goto('/de/cocktails');

		const input = page.getByLabel('Zutat zu „Mit“ hinzufügen');

		await expect(input).toBeVisible();
		await input.fill('zitron');

		await expect(
			page.getByRole('button', {
				name: /^Zitronensaft\b/,
			}),
		).toBeVisible();
	});
});

test.describe('taking filters off', () => {
	test('a filter’s × takes it off', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'With', 'camp', 'Campari');
		await expect(getCard(page, 'Gimlet')).toHaveCount(0);

		await getFilters(page)
			.getByRole('button', {
				name: 'Remove filter Campari',
				exact: true,
			})
			.click();

		await expect(getCard(page, 'Gimlet', getList(page, /^Ready now\b/))).toBeVisible();
	});

	test('Clear filters takes them all off', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await addFilter(page, 'With', 'camp', 'Campari');
		await pickStrength(page, 'Weak');

		await getFilters(page)
			.getByRole('button', {
				name: 'Clear filters',
			})
			.click();

		await expect(
			getList(page, /^Ready now\b/).getByRole('heading', {
				level: 2,
			}),
		).toHaveText(/^Ready now\s*14$/);
	});
});

test('on desktop the filters stay in view while the lists scroll', async ({ page }) => {
	await openCocktails(page, WELL_STOCKED);

	await getList(page, /^1 ingredient away\b/)
		.getByRole('button', {
			name: 'Show all 79',
		})
		.click();

	await getList(page, /^4\+ ingredients away\b/).scrollIntoViewIfNeeded();

	await expect(
		getFilters(page).getByRole('heading', {
			name: 'Filters',
		}),
	).toBeInViewport();
});

test.describe('on a phone', () => {
	test.use({
		viewport: {
			width: 390,
			height: 844,
		},
	});

	function getToggle(page: Page) {
		return getFilters(page).getByRole('button', {
			name: /^Filters\b/,
		});
	}

	async function unfold(page: Page) {
		await expect(getToggle(page)).toBeVisible();
		await getToggle(page).click();
	}

	test('the filters start folded', async ({ page }) => {
		await page.goto('/cocktails');
		await expect(getToggle(page)).toBeVisible();

		await expect(getFilters(page).getByLabel('Add an ingredient to “With”')).toBeHidden();
	});

	test('the Filters button unfolds them', async ({ page }) => {
		await page.goto('/cocktails');
		await unfold(page);

		await expect(getFilters(page).getByLabel('Add an ingredient to “With”')).toBeVisible();
	});

	test('the Filters button counts the filters you set', async ({ page }) => {
		await page.goto('/cocktails');
		await unfold(page);
		await pickStrength(page, 'Weak');

		await expect(getToggle(page)).toHaveText(/^Filters\s*1$/);
	});

	test('folded, the filters you set stay in view', async ({ page }) => {
		await page.goto('/cocktails');
		await unfold(page);
		await addFilter(page, 'With', 'camp', 'Campari');
		await getToggle(page).click();

		await expect(
			getFilters(page).getByText('With Campari', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('folded, a filter’s × takes it off', async ({ page }) => {
		await openCocktails(page, WELL_STOCKED);
		await unfold(page);
		await addFilter(page, 'With', 'camp', 'Campari');
		await getToggle(page).click();
		await expect(getCard(page, 'Gimlet')).toHaveCount(0);

		await getFilters(page)
			.getByRole('button', {
				name: 'Remove filter Campari',
				exact: true,
			})
			.click();

		await expect(getCard(page, 'Gimlet', getList(page, /^Ready now\b/))).toBeVisible();
	});
});
