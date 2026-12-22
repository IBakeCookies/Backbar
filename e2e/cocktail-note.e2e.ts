/* A user keeps their own note on a cocktail ("less sugar", "Plymouth works
   better") in a "Your note" box under the cocktail's steps, in a card of its own
   when the cocktail has none. It saves
   as they type and is there on their next visit; clearing the box removes it.
   Notes travel in the bar backup file. In a browser that cannot save, a note
   lasts the visit. */

import { expect, test, type Page } from '@playwright/test';
import { readSavedNotes, refuseStorage } from '#e2e/browser-storage.ts';
import {
	exportBar,
	IMPORTED,
	importBar,
	jsonFile,
	openOtherBrowser,
	openShelf,
	REFUSED,
} from '#e2e/bar-backup.ts';
import { openCocktail, openSimilar, PHOTO_HOST } from '#e2e/cocktail-page.ts';

const NOTE = 'Less sugar. Plymouth works better.';

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

function getNoteBox(page: Page, name = 'Your note') {
	return page.getByRole('textbox', {
		name,
		exact: true,
	});
}

function getTitle(page: Page, name: string) {
	return page.getByRole('heading', {
		level: 1,
		name,
		exact: true,
	});
}

async function writeNote(page: Page, note: string) {
	// Fails in seconds, not on the fill's 60 s timeout, while the box is absent.
	await expect(getNoteBox(page)).toBeVisible();
	await getNoteBox(page).fill(note);
}

function saved(cocktailId: string, note: string) {
	return {
		cocktailId,
		note,
	};
}

/** Margarita's note, then Batanga from its Similar list, in-app; the note is not waited on. */
async function writeNoteAndLeave(page: Page) {
	await writeNote(page, NOTE);
	await openSimilar(page, 'Batanga');
	await expect(getTitle(page, 'Batanga')).toBeVisible();
}

/** An own cocktail saved without steps, brought in by a bar file. */
async function openCocktailWithoutSteps(page: Page) {
	await openShelf(page);
	const bar = JSON.parse((await exportBar(page)).buffer.toString()) as Record<string, unknown>;

	bar.cocktails = [
		{
			id: 'gin-neat',
			name: 'Gin Neat',
			method: {
				en: 'Build',
			},
			instructions: '',
			lines: [
				{
					ingredientId: 'gin',
					amount: 60,
					unit: {
						en: 'ml',
					},
					isOptional: false,
				},
			],
		},
	];

	await importBar(page, jsonFile(bar));
	await expect(page.getByText(IMPORTED)).toBeVisible();
	await page.goto('/cocktail/gin-neat');
	await expect(getTitle(page, 'Gin Neat')).toBeVisible();
}

test.describe('where the box sits', () => {
	test('in the Instructions card', async ({ page }) => {
		await page.goto('/cocktail/gimlet');

		await expect(
			page
				.getByRole('region', {
					name: 'Instructions',
				})
				.getByRole('textbox', {
					name: 'Your note',
					exact: true,
				}),
		).toBeVisible();
	});

	test('a cocktail of your own with no steps keeps it in a card of its own', async ({ page }) => {
		await openCocktailWithoutSteps(page);

		await expect(
			page
				.getByRole('region', {
					name: 'Your note',
					exact: true,
				})
				.getByRole('textbox', {
					name: 'Your note',
					exact: true,
				}),
		).toBeVisible();

		// Nothing to step through: e2e/mixing-mode.e2e.ts has the rest of Start mixing.
		await expect
			.soft(
				page.getByRole('button', {
					name: 'Start mixing',
				}),
			)
			.toHaveCount(0);
	});
});

test.describe('on a cocktail’s page', () => {
	test('a note you write is still there after a reload', async ({ page }) => {
		await openCocktail(page, 'gimlet', []);
		await writeNote(page, NOTE);
		await expect.poll(() => readSavedNotes(page)).toContainEqual(saved('gimlet', NOTE));

		await page.reload();

		await expect(getNoteBox(page)).toHaveValue(NOTE);
	});

	test('a note you clear stays cleared after a reload', async ({ page }) => {
		await openCocktail(page, 'gimlet', []);
		await writeNote(page, NOTE);
		await expect.poll(() => readSavedNotes(page)).toContainEqual(saved('gimlet', NOTE));
		await writeNote(page, '');
		await expect.poll(() => readSavedNotes(page)).toEqual([]);

		await page.reload();

		await expect(getNoteBox(page)).toHaveValue('');
	});

	test('the cocktail you open from Similar starts without it', async ({ page }) => {
		await openCocktail(page, 'margarita', []);

		await writeNoteAndLeave(page);

		await expect(getNoteBox(page)).toHaveValue('');
	});

	test('it is there again when you come back', async ({ page }) => {
		await openCocktail(page, 'margarita', []);
		await writeNoteAndLeave(page);

		await page.goBack();

		await expect(getTitle(page, 'Margarita')).toBeVisible();
		await expect(getNoteBox(page)).toHaveValue(NOTE);
	});

	test('in German, the box is called “Deine Notiz”', async ({ page }) => {
		await page.goto('/de/cocktail/gimlet');

		await expect(getNoteBox(page, 'Deine Notiz')).toBeVisible();
	});
});

test.describe('your bar file', () => {
	test('brings your notes to another browser', async ({ page, browser }) => {
		await openCocktail(page, 'gimlet', []);
		await writeNote(page, NOTE);
		const file = await exportBar(page);
		const other = await openOtherBrowser(browser);
		await openShelf(other);
		await importBar(other, file);
		await expect.poll(() => readSavedNotes(other)).toContainEqual(saved('gimlet', NOTE));

		await other.goto('/cocktail/gimlet');

		await expect(getNoteBox(other)).toHaveValue(NOTE);
	});

	test('replaces the notes the other browser had', async ({ page, browser }) => {
		await openShelf(page);
		const file = await exportBar(page);
		const other = await openOtherBrowser(browser);
		await openCocktail(other, 'negroni', []);
		await writeNote(other, 'Too bitter.');

		// On Negroni's page, so the box shows the bar in memory, not one read back.
		await importBar(other, file);

		await expect(getNoteBox(other)).toHaveValue('');
	});

	test('a file from before notes is refused', async ({ page }) => {
		await openShelf(page);

		await importBar(
			page,
			jsonFile({
				app: 'backbar',
				version: 2,
				shelf: ['gin'],
				ratings: [],
				cocktails: [],
			}),
		);

		await expect(page.getByText(REFUSED)).toBeVisible();
	});

	test('a file without its notes is refused', async ({ page }) => {
		await openShelf(page);

		const exported = JSON.parse((await exportBar(page)).buffer.toString()) as Record<
			string,
			unknown
		>;

		delete exported.notes;

		await importBar(page, jsonFile(exported));

		await expect(page.getByText(REFUSED)).toBeVisible();
	});
});

test.describe('in a browser that cannot save', () => {
	test('a note lasts the visit', async ({ page }) => {
		await refuseStorage(page);
		await page.goto('/cocktail/margarita');
		await writeNoteAndLeave(page);

		await page.goBack();

		await expect(getTitle(page, 'Margarita')).toBeVisible();
		await expect(getNoteBox(page)).toHaveValue(NOTE);
	});
});
