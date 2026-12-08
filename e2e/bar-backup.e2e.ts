/* From a menu in the nav a user exports their bar (the bottles ticked and the
   cocktails rated) as a file, and imports such a file in any browser, where it
   replaces the bar that browser had. A file that is not a Backbar bar changes
   nothing. In a browser that cannot save, both work for the visit, like ticks. */

import { readFile } from 'node:fs/promises';
import { expect, test, type Browser, type Page } from '@playwright/test';
import {
	readSavedRatings,
	readSavedShelf,
	refuseStorage,
	stockRatings,
	stockShelf,
} from '#e2e/browser-storage.ts';
import { getRatingButton, PHOTO_HOST } from '#e2e/cocktail-page.ts';

type BarFile = {
	name: string;
	mimeType: string;
	buffer: Buffer;
};

const IMPORTED = 'Bar imported.';
const REFUSED = "Couldn't import that file, so your bar is unchanged.";

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

function bottle(page: Page, name: RegExp) {
	return page.getByRole('checkbox', {
		name,
	});
}

function getMenuItem(page: Page, name: 'Export bar' | 'Import bar') {
	return page.getByRole('menuitem', {
		name,
	});
}

/** In the nav, on every page. */
async function openBarMenu(page: Page) {
	await page
		.getByRole('banner')
		.getByRole('button', {
			name: 'Bar backup',
			exact: true,
		})
		.click();
}

/** /shelf once its list has loaded, so the bar is read and the menu is live. */
async function openShelf(page: Page) {
	await page.goto('/shelf');
	await expect(bottle(page, /^Gin\b/)).toBeVisible();
}

async function startExport(page: Page) {
	await openBarMenu(page);
	const download = page.waitForEvent('download');
	await getMenuItem(page, 'Export bar').click();

	return download;
}

/** Exports the bar the page holds and hands back the file, as another browser would receive it. */
async function exportBar(page: Page): Promise<BarFile> {
	const download = await startExport(page);

	return {
		name: download.suggestedFilename(),
		mimeType: 'application/json',
		buffer: await readFile(await download.path()),
	};
}

/** A file exported from a browser whose shelf and ratings are these. */
async function exportFrom(
	page: Page,
	shelf: string[],
	ratings: Record<string, 'like' | 'dislike'> = {},
) {
	await stockShelf(page, shelf);
	await stockRatings(page, ratings);
	await openShelf(page);

	return exportBar(page);
}

async function importBar(page: Page, file: BarFile) {
	await openBarMenu(page);
	const chooser = page.waitForEvent('filechooser');
	await getMenuItem(page, 'Import bar').click();
	await (await chooser).setFiles(file);
}

/** A page in a second browser: its own storage, nothing shared with `page`. */
async function openOtherBrowser(browser: Browser) {
	const context = await browser.newContext();
	const page = await context.newPage();
	await page.route(PHOTO_HOST, (route) => route.abort());

	return page;
}

/** The exported file's content, for a test to tamper with. */
async function exportJson(page: Page, shelf: string[]) {
	const file = await exportFrom(page, shelf);

	return JSON.parse(file.buffer.toString()) as {
		version: number;
	};
}

function jsonFile(content: unknown): BarFile {
	return {
		name: 'bar.json',
		mimeType: 'application/json',
		buffer: Buffer.from(JSON.stringify(content)),
	};
}

test.describe('Export bar', () => {
	test('downloads your bar as a dated JSON file', async ({ page }) => {
		await openShelf(page);

		const download = await startExport(page);

		expect(download.suggestedFilename()).toMatch(/^backbar-\d{4}-\d{2}-\d{2}\.json$/);
	});
});

test.describe('Import bar', () => {
	test('ticks the exported bottles in another browser', async ({ page, browser }) => {
		const file = await exportFrom(page, ['gin']);
		const other = await openOtherBrowser(browser);
		await openShelf(other);

		await importBar(other, file);

		await expect(bottle(other, /^Gin\b/)).toBeChecked();
	});

	test('brings the exported ratings to another browser', async ({ page, browser }) => {
		const file = await exportFrom(page, ['gin'], {
			gimlet: 'like',
		});

		const other = await openOtherBrowser(browser);
		await openShelf(other);

		await importBar(other, file);
		await expect.poll(() => readSavedRatings(other)).toContain('gimlet');
		await other.goto('/cocktail/gimlet');

		await expect(getRatingButton(other, 'Like')).toHaveAttribute('aria-pressed', 'true');
	});

	test('unticks the bottles the file does not have', async ({ page, browser }) => {
		const file = await exportFrom(page, ['gin']);
		const other = await openOtherBrowser(browser);
		await stockShelf(other, ['lemon-juice']);
		await openShelf(other);

		await importBar(other, file);

		await expect(bottle(other, /^Lemon juice\b/)).not.toBeChecked();
	});

	test('takes back the ratings the file does not have', async ({ page, browser }) => {
		const file = await exportFrom(page, ['gin']);
		const other = await openOtherBrowser(browser);
		await stockShelf(other, ['gin']);

		await stockRatings(other, {
			negroni: 'dislike',
		});

		await openShelf(other);

		await importBar(other, file);
		await expect.poll(() => readSavedRatings(other)).not.toContain('negroni');
		await other.goto('/cocktail/negroni');

		await expect(getRatingButton(other, 'Dislike')).toHaveAttribute('aria-pressed', 'false');
	});

	test('keeps the imported bottles after a reload', async ({ page, browser }) => {
		const file = await exportFrom(page, ['gin']);
		const other = await openOtherBrowser(browser);
		await openShelf(other);

		await importBar(other, file);
		await expect.poll(() => readSavedShelf(other)).toContain('gin');
		await other.reload();

		await expect(bottle(other, /^Gin\b/)).toBeChecked();
	});

	test('says the bar was imported', async ({ page, browser }) => {
		const file = await exportFrom(page, ['gin']);
		const other = await openOtherBrowser(browser);
		await openShelf(other);

		await importBar(other, file);

		await expect(other.getByText(IMPORTED)).toBeVisible();
	});
});

test.describe('a file that is not a Backbar bar', () => {
	test('says it cannot be imported', async ({ page }) => {
		await openShelf(page);

		await importBar(page, {
			name: 'shopping-list.txt',
			mimeType: 'text/plain',
			buffer: Buffer.from('gin, limes, sugar'),
		});

		await expect(page.getByText(REFUSED)).toBeVisible();
	});

	test('leaves your bar as it was', async ({ page }) => {
		await stockShelf(page, ['lemon-juice']);
		await openShelf(page);

		await importBar(
			page,
			jsonFile({
				app: 'fallow',
				schemaVersion: 9,
				stores: {},
			}),
		);

		await expect(page.getByText(REFUSED)).toBeVisible();

		await expect(bottle(page, /^Lemon juice\b/)).toBeChecked();
	});

	test('from a newer Backbar leaves your bar as it was', async ({ page }) => {
		const exported = await exportJson(page, ['gin']);
		await stockShelf(page, ['lemon-juice']);
		await openShelf(page);

		await importBar(
			page,
			jsonFile({
				...exported,
				version: exported.version + 1,
			}),
		);

		await expect(page.getByText(REFUSED)).toBeVisible();

		await expect(bottle(page, /^Lemon juice\b/)).toBeChecked();
	});

	// Replace would turn a list that is not there into an empty one.
	for (const list of ['shelf', 'ratings']) {
		test(`without its ${list} leaves your bar as it was`, async ({ page }) => {
			const exported = await exportJson(page, ['gin']);
			await stockShelf(page, ['lemon-juice']);
			await openShelf(page);

			await importBar(
				page,
				jsonFile({
					...exported,
					[list]: undefined,
				}),
			);

			await expect(page.getByText(REFUSED)).toBeVisible();

			await expect(bottle(page, /^Lemon juice\b/)).toBeChecked();
		});
	}
});

test.describe('while your bar is still loading', () => {
	test.beforeEach(async ({ page }) => {
		await page.addInitScript(() => {
			// A request that never fires: the bar's read never settles.
			IDBFactory.prototype.open = () => ({}) as IDBOpenDBRequest;
		});

		await page.goto('/');
		await expect(page.getByText('Loading your shelf…')).toBeAttached();
		await openBarMenu(page);
	});

	// Or it would download an empty bar.
	test('Export bar is not offered yet', async ({ page }) => {
		await expect(getMenuItem(page, 'Export bar')).toBeDisabled();
	});

	// Or an import resolved against no catalogue would empty the bar.
	test('Import bar is not offered yet', async ({ page }) => {
		await expect(getMenuItem(page, 'Import bar')).toBeDisabled();
	});
});

test.describe('in a browser that cannot save', () => {
	test('Export bar downloads the bottles ticked this visit', async ({ page, browser }) => {
		await refuseStorage(page);
		await openShelf(page);
		await bottle(page, /^Gin\b/).check();
		const file = await exportBar(page);
		const other = await openOtherBrowser(browser);
		await openShelf(other);

		await importBar(other, file);

		await expect(bottle(other, /^Gin\b/)).toBeChecked();
	});

	test('Import bar ticks the file’s bottles for this visit', async ({ page, browser }) => {
		const file = await exportFrom(page, ['gin']);
		const other = await openOtherBrowser(browser);
		await refuseStorage(other);
		await openShelf(other);

		await importBar(other, file);

		await expect(bottle(other, /^Gin\b/)).toBeChecked();
	});
});
