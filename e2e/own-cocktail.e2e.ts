/* A user adds a cocktail of their own from /cocktails: a name, a method, the
   bottles it takes (picked from the catalogue) with their amounts, and the
   steps. From then on it counts wherever a catalogue cocktail does (the lists,
   search, the shelf's matches, likes) and travels in the bar file, and they
   can delete it again from its page. In a browser that cannot save, it works
   for the visit. */

import { expect, test, type Page } from '@playwright/test';
import {
	readSavedOwnCocktailNames,
	readSavedOwnCocktails,
	readSavedRatings,
	refuseStorage,
	stockRatings,
	stockShelf,
} from '#e2e/browser-storage.ts';
import {
	exportBar,
	IMPORTED,
	importBar,
	jsonFile,
	openOtherBrowser,
	openShelf,
	REFUSED,
} from '#e2e/bar-backup.ts';
import {
	getCard,
	getList,
	getRatingButton,
	getSearchBox,
	PHOTO_HOST,
	rate,
} from '#e2e/cocktail-page.ts';

type Line = {
	ingredient: string;
	amount: number;
	unit?: string;
	isOptional?: boolean;
};

type Draft = {
	name: string;
	method: string;
	lines: Line[];
	instructions: string;
};

// Gin is 40 %: 60 ml of 105, shaken, is 18.3 %.
const BACKBAR_SOUR: Draft = {
	name: 'Backbar Sour',
	method: 'Shake',
	lines: [
		{
			ingredient: 'Gin',
			amount: 60,
		},
		{
			ingredient: 'Lemon juice',
			amount: 30,
		},
		{
			ingredient: 'Simple Syrup',
			amount: 15,
		},
	],
	instructions: 'Shake hard with ice and strain into a coupe.',
};

const SPARE_ROOM_FIZZ: Draft = {
	name: 'Spare Room Fizz',
	method: 'Build',
	lines: [
		{
			ingredient: 'Gin',
			amount: 50,
		},
		{
			ingredient: 'Tonic',
			amount: 100,
		},
	],
	instructions: 'Build over ice.',
};

const BITTERS: Line = {
	ingredient: 'Angostura aromatic bitters',
	amount: 2,
	unit: 'dash',
};

// Makes Backbar Sour.
const SOUR_SHELF = ['gin', 'lemon-juice', 'simple-syrup'];

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

function getField(page: Page, label: string) {
	return page.getByLabel(label, {
		exact: true,
	});
}

function getName(page: Page, name: string) {
	return page.getByRole('heading', {
		level: 1,
		name,
		exact: true,
	});
}

function getSave(page: Page) {
	return page.getByRole('button', {
		name: 'Save cocktail',
		exact: true,
	});
}

function getRow(page: Page, ingredient: string) {
	return page.getByRole('listitem').filter({
		has: page.getByText(ingredient, {
			exact: true,
		}),
	});
}

function getDeleteDialog(page: Page, name: string) {
	return page.getByRole('dialog', {
		name: `Delete ${name}?`,
	});
}

async function openNewCocktail(page: Page) {
	await page.goto('/cocktail/new');
	// Fails in seconds, not on a fill's 60 s timeout, while the form is absent.
	await expect(getField(page, 'Name')).toBeVisible();
}

async function pickIngredient(page: Page, ingredient: string) {
	await getField(page, 'Add an ingredient').fill(ingredient);

	await page
		.getByRole('button')
		.filter({
			has: page.getByText(ingredient, {
				exact: true,
			}),
		})
		.click();
}

async function fillDraft(page: Page, { name, method, lines, instructions }: Draft) {
	await getField(page, 'Name').fill(name);

	await getField(page, 'Method').selectOption({
		label: method,
	});

	for (const { ingredient, amount, unit = 'ml', isOptional = false } of lines) {
		await pickIngredient(page, ingredient);
		await getField(page, `Amount of ${ingredient}`).fill(String(amount));

		await getField(page, `Unit of ${ingredient}`).selectOption({
			label: unit,
		});

		if (isOptional) await getField(page, `${ingredient} is optional`).check();
	}

	await getField(page, 'Instructions').fill(instructions);
}

/** Adds the cocktail from the form and lands on its page. */
async function addCocktail(page: Page, draft: Draft) {
	await openNewCocktail(page);
	await fillDraft(page, draft);
	await getSave(page).click();
	await expect(getName(page, draft.name)).toBeVisible();
}

/** A test loads pages faster than any person, so it waits on the write before the next full load. */
async function waitUntilSaved(page: Page, ownCocktailCount: number) {
	await expect.poll(() => readSavedOwnCocktails(page)).toHaveLength(ownCocktailCount);
}

async function startDelete(page: Page) {
	const button = page.getByRole('button', {
		name: 'Delete cocktail',
		exact: true,
	});

	// Fails in seconds, not on the click's 60 s timeout, while the button is absent.
	await expect(button).toBeVisible();
	await button.click();
}

async function confirmDelete(page: Page, name: string) {
	await getDeleteDialog(page, name)
		.getByRole('button', {
			name: 'Delete',
			exact: true,
		})
		.click();
}

/** In-app, so the bar in memory is what the next page reads. */
async function goVia(page: Page, link: 'Home' | 'Cocktails') {
	await page
		.getByRole('banner')
		.getByRole('link', {
			name: link,
			exact: true,
		})
		.click();
}

async function search(page: Page, text: string) {
	await goVia(page, 'Cocktails');
	await getSearchBox(page).fill(text);
}

function getResultCount(page: Page, text: string) {
	return page.getByRole('heading', {
		name: new RegExp(`for “${text}”$`),
	});
}

test.describe('New cocktail', () => {
	test('is offered on /cocktails', async ({ page }) => {
		await page.goto('/cocktails');

		const link = page.getByRole('link', {
			name: 'New cocktail',
			exact: true,
		});

		// Fails in seconds, not on the click's 60 s timeout, while the link is absent.
		await expect(link).toBeVisible();
		await link.click();

		await expect(getName(page, 'New cocktail')).toBeVisible();
	});

	test('Save stays off until the cocktail has a name', async ({ page }) => {
		await openNewCocktail(page);

		await fillDraft(page, {
			...BACKBAR_SOUR,
			name: '',
		});

		await expect(getSave(page)).toBeDisabled();
	});

	test('Save stays off until it has an ingredient', async ({ page }) => {
		await openNewCocktail(page);

		await fillDraft(page, {
			...BACKBAR_SOUR,
			lines: [],
		});

		await expect(getSave(page)).toBeDisabled();
	});

	test('Save stays off while a line has no amount', async ({ page }) => {
		await openNewCocktail(page);
		await fillDraft(page, BACKBAR_SOUR);
		await getField(page, 'Amount of Gin').clear();

		await expect(getSave(page)).toBeDisabled();
	});

	test('an ingredient picked by mistake can be taken out', async ({ page }) => {
		await openNewCocktail(page);
		await pickIngredient(page, 'Gin');

		await page
			.getByRole('button', {
				name: 'Remove Gin',
				exact: true,
			})
			.click();

		await expect(getField(page, 'Amount of Gin')).toHaveCount(0);
	});
});

test.describe('a cocktail you add', () => {
	test('opens on its own page', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);

		await expect(page).toHaveURL(/\/cocktail\/(?!new$)[^/]+$/);
	});

	test('lists its ingredients with their amounts', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);

		await expect(getRow(page, 'Gin')).toContainText('60 ml');
	});

	test('shows the steps you wrote', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);

		await expect(page.getByText(BACKBAR_SOUR.instructions)).toBeVisible();
	});

	test('gets its strength from its bottles', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);

		await expect(
			page.getByText('18%', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('a line in dashes reads in the plural', async ({ page }) => {
		await addCocktail(page, {
			...BACKBAR_SOUR,
			lines: [...BACKBAR_SOUR.lines, BITTERS],
		});

		await expect(getRow(page, BITTERS.ingredient)).toContainText('2 dashes');
	});

	test('in German, names its method in German', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await waitUntilSaved(page, 1);
		await page.goto(`/de${new URL(page.url()).pathname}`);

		await expect(
			page.getByText('Shaken', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('an optional line never counts as missing', async ({ page }) => {
		await stockShelf(page, SOUR_SHELF);

		await addCocktail(page, {
			...BACKBAR_SOUR,
			lines: [
				...BACKBAR_SOUR.lines,
				{
					...BITTERS,
					isOptional: true,
				},
			],
		});

		await expect(page.getByText('You have everything for this one.')).toBeVisible();
	});

	test('is ready on /cocktails when your shelf has its bottles', async ({ page }) => {
		await stockShelf(page, SOUR_SHELF);
		await addCocktail(page, BACKBAR_SOUR);
		await goVia(page, 'Cocktails');

		await expect(getCard(page, 'Backbar Sour', getList(page, /^Ready now\b/))).toBeVisible();
	});

	test('search finds it by name', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await search(page, 'backbar');

		await expect(getCard(page, 'Backbar Sour')).toBeVisible();
	});

	test('is still there after a reload', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await waitUntilSaved(page, 1);
		await page.reload();

		await expect(getName(page, 'Backbar Sour')).toBeVisible();
	});

	test('two with the same name are both kept', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await waitUntilSaved(page, 1);
		await addCocktail(page, BACKBAR_SOUR);
		// Read back from storage: ids made from the name would save one over the other.
		await waitUntilSaved(page, 2);
		await page.goto('/cocktails');
		await getSearchBox(page).fill('backbar');

		await expect(getResultCount(page, 'backbar')).toHaveText('2 results for “backbar”');
	});

	test('a like on it is still there after a reload', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await rate(page, 'Like');
		await expect.poll(() => readSavedRatings(page)).toHaveLength(1);
		await waitUntilSaved(page, 1);
		await page.reload();

		await expect(getRatingButton(page, 'Like')).toHaveAttribute('aria-pressed', 'true');
	});
});

test.describe('Delete cocktail', () => {
	test('a cocktail from the catalogue has none', async ({ page }) => {
		await page.goto('/cocktail/negroni');
		await expect(getName(page, 'Negroni')).toBeVisible();

		await expect(
			page.getByRole('button', {
				name: 'Delete cocktail',
			}),
		).toHaveCount(0);
	});

	test('asks before it deletes', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await startDelete(page);

		await expect(getDeleteDialog(page, 'Backbar Sour')).toContainText("This can't be undone.");
	});

	test('Cancel keeps the cocktail', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await startDelete(page);

		await getDeleteDialog(page, 'Backbar Sour')
			.getByRole('button', {
				name: 'Cancel',
				exact: true,
			})
			.click();

		await search(page, 'backbar');

		await expect(getCard(page, 'Backbar Sour')).toBeVisible();
	});

	test('Delete takes you to /cocktails', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await startDelete(page);
		await confirmDelete(page, 'Backbar Sour');

		await expect(page).toHaveURL(/\/cocktails$/);
	});

	test('search no longer finds a deleted cocktail', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await startDelete(page);
		await confirmDelete(page, 'Backbar Sour');
		await getSearchBox(page).fill('backbar');

		await expect(page.getByText('No cocktail is called “backbar”.')).toBeVisible();
	});

	test('a deleted cocktail’s page is gone after a reload', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		const address = page.url();
		await startDelete(page);
		await confirmDelete(page, 'Backbar Sour');
		await waitUntilSaved(page, 0);
		await page.goto(address);

		await expect(getName(page, 'Cocktail not found')).toBeVisible();
	});

	test('a deleted cocktail leaves Home’s Likes', async ({ page }) => {
		await stockShelf(page, SOUR_SHELF);

		await stockRatings(page, {
			gimlet: 'like',
		});

		await addCocktail(page, BACKBAR_SOUR);
		await rate(page, 'Like');
		await startDelete(page);
		await confirmDelete(page, 'Backbar Sour');
		await goVia(page, 'Home');

		await expect(getList(page, /^Liked$/).getByRole('link')).toHaveText(['Gimlet']);
	});
});

/* A user changes a cocktail they added: Edit cocktail on its page opens the
   New cocktail form, filled in with what they saved, and Save puts the change
   on the cocktail's page at the same address. Leaving without Save changes
   nothing.

   Tests: e2e/own-cocktail.e2e.ts, "Edit cocktail" (this describe)
   Pins: "Edit cocktail › a cocktail from the catalogue has none"
   Out of scope:
   - Editing or copying a catalogue cocktail (the user: own cocktails only).
   - A "Discard changes?" guard; leaving drops the draft, as New cocktail does (the user).
   - Lines naming a bottle the catalogue lacks: still the later "new bottles" slice.
   - A method or unit the catalogue never uses, reachable only from a hand-edited
     bar file: its select opens blank and Save waits for a pick.
   Read before building:
   - src/routes/(app)/cocktail/new/+page.svelte — the form and draft that move
     into the shared component.
   - src/lib/presentation/AGENTS.md — "Components" (no store reads: the form
     takes what it needs as props); "A seeded editor copies its seed at mount"
     (mount the form once the store has loaded, or a direct load of the edit
     address opens it empty); Settled decisions, "The `/cocktails` filter and
     the `/cocktail/new` draft stay in their routes" — reword it in this diff
     for the shared form (the user approved; still no store).
   - src/lib/business/store/shelf-store.svelte.ts — addOwnCocktail,
     canAddOwnCocktail, deleteOwnCocktail: the update sits beside them, keeps
     the id, replaces the cocktail in place and re-reads it through
     resolveOwnCocktails, so the strength follows.
   - src/lib/business/model/own-cocktail.ts — pickOwnCocktail is already the
     Cocktail → saved shape that seeds the form; routes reach it through the
     store (presentation-not-to-business-model).
   - src/lib/data/repository/own-cocktail-repository.ts — $updateOwnCocktail
     is already an upsert; the data layer does not change.
   - src/routes/(app)/cocktail/[id]/+page.svelte — Edit goes beside Delete,
     under the same isOwn; its not-found branch is what the edit address shows
     for a catalogue or unknown id.
   Decisions:
   - One form component, presentation/component/own-cocktail-form.svelte, that
     both routes render (the user). Rejected one route that also edits
     (/cocktail/new?edit=<id>), because the address reads wrong. Each route
     passes its own save (add or update), so nothing picks between writes (R2).
   - Edit has its own address, /cocktail/<id>/edit (the user). Rejected editing
     in place on the cocktail's page.
   - The id stays, so the address, like and note stay with the cocktail.
   - My calls, overrulable: Edit cocktail is a link (it navigates), "Cocktail
     bearbeiten" in German; the form
     keeps "Save cocktail"; the edit page's heading is "Edit cocktail" and its
     back link returns to the cocktail's page; a catalogue or unknown id reads
     "Cocktail not found", status 200, like the cocktail page. */

const EDITED_NAME = 'Backbar Fizz';

function getEditLink(page: Page) {
	return page.getByRole('link', {
		name: 'Edit cocktail',
		exact: true,
	});
}

/** From the cocktail's page to its filled-in form. */
async function openEdit(page: Page) {
	// Fails in seconds, not on the click's 60 s timeout, while the link is absent.
	await expect(getEditLink(page)).toBeVisible();
	await getEditLink(page).click();
	await expect(getField(page, 'Name')).toBeVisible();
}

/** Saves the form and lands on the cocktail's page. */
async function saveEdit(page: Page, name: string) {
	await getSave(page).click();
	// The heading alone could be the form's, so the address proves Save left it.
	await expect(page).not.toHaveURL(/\/edit$/);
	await expect(getName(page, name)).toBeVisible();
}

async function rename(page: Page, name: string) {
	await openEdit(page);
	await getField(page, 'Name').fill(name);
	await saveEdit(page, name);
}

test.describe('Edit cocktail', () => {
	test('a cocktail from the catalogue has none', async ({ page }) => {
		await page.goto('/cocktail/negroni');
		await expect(getName(page, 'Negroni')).toBeVisible();

		await expect(getEditLink(page)).toHaveCount(0);
	});

	test('opens with its name filled in', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await openEdit(page);

		await expect(getField(page, 'Name')).toHaveValue(BACKBAR_SOUR.name);
	});

	test('opens with its amounts filled in', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await openEdit(page);

		await expect(getField(page, 'Amount of Gin')).toHaveValue('60');
	});

	test('opens with its steps filled in', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await openEdit(page);

		await expect(getField(page, 'Instructions')).toHaveValue(BACKBAR_SOUR.instructions);
	});

	test('opens filled in when its address is loaded directly', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await waitUntilSaved(page, 1);
		await page.goto(`${new URL(page.url()).pathname}/edit`);

		await expect(getField(page, 'Name')).toHaveValue(BACKBAR_SOUR.name);
	});

	test('Save takes you back to its page', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		const address = page.url();
		await openEdit(page);
		await getSave(page).click();

		await expect(page).toHaveURL(address);
	});

	test('a new name shows on its page', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await openEdit(page);
		await getField(page, 'Name').fill(EDITED_NAME);
		await getSave(page).click();

		await expect(getName(page, EDITED_NAME)).toBeVisible();
	});

	test('a changed amount shows on its page', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await openEdit(page);
		await getField(page, 'Amount of Gin').fill('45');
		await saveEdit(page, BACKBAR_SOUR.name);

		await expect(getRow(page, 'Gin')).toContainText('45 ml');
	});

	test('an ingredient you take out leaves its page', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await openEdit(page);

		await page
			.getByRole('button', {
				name: 'Remove Simple Syrup',
				exact: true,
			})
			.click();

		await saveEdit(page, BACKBAR_SOUR.name);

		await expect(getRow(page, 'Simple Syrup')).toHaveCount(0);
	});

	// 30 ml of gin in 75, shaken, is 12.8 %.
	test('its strength follows the new amounts', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await openEdit(page);
		await getField(page, 'Amount of Gin').fill('30');
		await saveEdit(page, BACKBAR_SOUR.name);

		await expect(
			page.getByText('13%', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('keeps the method you left alone', async ({ page }) => {
		await addCocktail(page, SPARE_ROOM_FIZZ);
		await openEdit(page);
		await saveEdit(page, SPARE_ROOM_FIZZ.name);

		await expect(
			page.getByText('Build', {
				exact: true,
			}),
		).toBeVisible();
	});

	test('keeps a unit you left alone', async ({ page }) => {
		await addCocktail(page, {
			...BACKBAR_SOUR,
			lines: [...BACKBAR_SOUR.lines, BITTERS],
		});

		await openEdit(page);
		await saveEdit(page, BACKBAR_SOUR.name);

		await expect(getRow(page, BITTERS.ingredient)).toContainText('2 dashes');
	});

	test('keeps an optional line optional', async ({ page }) => {
		await stockShelf(page, SOUR_SHELF);

		await addCocktail(page, {
			...BACKBAR_SOUR,
			lines: [
				...BACKBAR_SOUR.lines,
				{
					...BITTERS,
					isOptional: true,
				},
			],
		});

		await openEdit(page);
		await saveEdit(page, BACKBAR_SOUR.name);

		await expect(page.getByText('You have everything for this one.')).toBeVisible();
	});

	test('leaves one cocktail, not a copy', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await rename(page, EDITED_NAME);
		await search(page, 'backbar');

		await expect(getResultCount(page, 'backbar')).toHaveText('1 result for “backbar”');
	});

	test('is still as you edited it after a reload', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await rename(page, EDITED_NAME);
		await expect.poll(() => readSavedOwnCocktailNames(page)).toEqual([EDITED_NAME]);
		await page.reload();

		await expect(getName(page, EDITED_NAME)).toBeVisible();
	});

	test('a like on it stays after you edit it', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await rate(page, 'Like');
		await rename(page, EDITED_NAME);

		await expect(getRatingButton(page, 'Like')).toHaveAttribute('aria-pressed', 'true');
	});

	test('Save stays off when you clear its name', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await openEdit(page);
		await getField(page, 'Name').clear();

		await expect(getSave(page)).toBeDisabled();
	});

	test('leaving without Save keeps it as it was', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await openEdit(page);
		await getField(page, 'Name').fill(EDITED_NAME);
		await page.goBack();

		await expect(getName(page, BACKBAR_SOUR.name)).toBeVisible();
	});

	test('a catalogue cocktail’s edit address is not found', async ({ page }) => {
		await page.goto('/cocktail/negroni/edit');

		await expect(getName(page, 'Cocktail not found')).toBeVisible();
	});

	test('your bar file carries the edit', async ({ page, browser }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await rename(page, EDITED_NAME);
		const file = await exportBar(page);
		const other = await openOtherBrowser(browser);
		await openShelf(other);
		await importBar(other, file);
		await expect(other.getByText(IMPORTED)).toBeVisible();
		await search(other, 'backbar');

		await expect(getCard(other, EDITED_NAME)).toBeVisible();
	});

	test('in a browser that cannot save, works for the visit', async ({ page }) => {
		await refuseStorage(page);
		await addCocktail(page, BACKBAR_SOUR);
		await rename(page, EDITED_NAME);

		await expect(getName(page, EDITED_NAME)).toBeVisible();
	});

	test('in German, Edit and Save keep you in German', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await waitUntilSaved(page, 1);
		await page.goto(`/de${new URL(page.url()).pathname}`);

		const link = page.getByRole('link', {
			name: 'Cocktail bearbeiten',
			exact: true,
		});

		// Fails in seconds, not on the click's 60 s timeout, while the link is absent.
		await expect(link).toBeVisible();
		await link.click();
		await expect(page).toHaveURL(/\/de\/cocktail\/[^/]+\/edit$/);

		await page
			.getByRole('button', {
				name: 'Cocktail speichern',
				exact: true,
			})
			.click();

		await expect(page).toHaveURL(/\/de\/cocktail\/[^/]+$/);
	});
});

test.describe('your bar file', () => {
	test('brings a cocktail you added to another browser', async ({ page, browser }) => {
		await addCocktail(page, BACKBAR_SOUR);
		const file = await exportBar(page);
		const other = await openOtherBrowser(browser);
		await openShelf(other);
		await importBar(other, file);
		await expect(other.getByText(IMPORTED)).toBeVisible();
		await search(other, 'backbar');

		await expect(getCard(other, 'Backbar Sour')).toBeVisible();
	});

	test('brings your like of it along', async ({ page, browser }) => {
		await addCocktail(page, BACKBAR_SOUR);
		await rate(page, 'Like');
		const file = await exportBar(page);
		const other = await openOtherBrowser(browser);
		await openShelf(other);
		await importBar(other, file);
		await expect(other.getByText(IMPORTED)).toBeVisible();
		await search(other, 'backbar');

		await getCard(other, 'Backbar Sour')
			.getByRole('link', {
				name: 'Backbar Sour',
			})
			.click();

		await expect(getRatingButton(other, 'Like')).toHaveAttribute('aria-pressed', 'true');
	});

	test('replaces the cocktails the other browser had added', async ({ page, browser }) => {
		await addCocktail(page, BACKBAR_SOUR);
		const file = await exportBar(page);
		const other = await openOtherBrowser(browser);
		await addCocktail(other, SPARE_ROOM_FIZZ);
		await importBar(other, file);
		await expect(other.getByText(IMPORTED)).toBeVisible();
		await search(other, 'spare room');

		await expect(other.getByText('No cocktail is called “spare room”.')).toBeVisible();
	});

	test('leaves out a cocktail naming a bottle Backbar no longer has', async ({ page, browser }) => {
		await addCocktail(page, BACKBAR_SOUR);

		const exported = JSON.parse((await exportBar(page)).buffer.toString()) as {
			cocktails: {
				lines: {
					ingredientId: string;
				}[];
			}[];
		};

		exported.cocktails[0].lines[0].ingredientId = 'retired-bitters';
		const other = await openOtherBrowser(browser);
		await openShelf(other);
		await importBar(other, jsonFile(exported));
		await expect(other.getByText(IMPORTED)).toBeVisible();
		await search(other, 'backbar');

		await expect(other.getByText('No cocktail is called “backbar”.')).toBeVisible();
	});

	test('a file from before own cocktails is refused', async ({ page }) => {
		await openShelf(page);

		await importBar(
			page,
			jsonFile({
				app: 'backbar',
				version: 1,
				shelf: ['gin'],
				ratings: [],
			}),
		);

		await expect(page.getByText(REFUSED)).toBeVisible();
	});

	test('a file without its cocktails is refused', async ({ page }) => {
		await addCocktail(page, BACKBAR_SOUR);

		const exported = JSON.parse((await exportBar(page)).buffer.toString()) as Record<
			string,
			unknown
		>;

		delete exported.cocktails;

		await importBar(page, jsonFile(exported));

		await expect(page.getByText(REFUSED)).toBeVisible();
	});
});

test.describe('in a browser that cannot save', () => {
	test('a cocktail you add opens for the visit', async ({ page }) => {
		await refuseStorage(page);
		await addCocktail(page, BACKBAR_SOUR);

		await expect(getName(page, 'Backbar Sour')).toBeVisible();
	});
});
