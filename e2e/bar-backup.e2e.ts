/* From a menu in the nav a user exports their bar (the bottles ticked and the
   cocktails rated) as a file, and imports such a file in any browser, where it
   replaces the bar that browser had. A file that is not a Backbar bar changes
   nothing. In a browser that cannot save, both work for the visit, like ticks. */

import { expect, test, type Page } from '@playwright/test';
import {
	readSavedRatings,
	readSavedShelf,
	refuseStorage,
	stockRatings,
	stockShelf,
} from '#e2e/browser-storage.ts';
import {
	bottle,
	exportBar,
	getBarBackupButton,
	getMenuItem,
	IMPORTED,
	importBar,
	jsonFile,
	openBarMenu,
	openOtherBrowser,
	openShelf,
	REFUSED,
	startExport,
} from '#e2e/bar-backup.ts';
import { getRatingButton, PHOTO_HOST } from '#e2e/cocktail-page.ts';

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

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

/** The exported file's content, for a test to tamper with. */
async function exportJson(page: Page, shelf: string[]) {
	const file = await exportFrom(page, shelf);

	return JSON.parse(file.buffer.toString()) as {
		version: number;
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

/* Once at least three things in your bar differ from your last export, the Bar
   backup button in the nav carries a dot, and its menu says how many changes
   are not exported yet. Nothing pops up, and nothing is timed: exporting clears
   it. The app also asks the browser to keep the bar when it frees up space. */
test.describe('Export reminder', () => {
	const unexported = (count: number) => `${count} changes not exported yet`;

	test('is not on the Bar backup button while fewer than three things changed', async ({
		page,
	}) => {
		await stockShelf(page, ['vodka', 'campari']);
		await openShelf(page);

		await expect(getBarBackupButton(page)).toHaveAccessibleDescription('');
	});

	test('shows on the Bar backup button once three things changed', async ({ page }) => {
		await stockShelf(page, ['vodka', 'campari', 'lemon-juice']);
		await openShelf(page);

		await expect(getBarBackupButton(page)).toHaveAccessibleDescription(unexported(3));
	});

	test('says in the backup menu how many changes are not exported', async ({ page }) => {
		await stockShelf(page, ['vodka', 'campari', 'lemon-juice', 'gin']);
		await openShelf(page);

		await openBarMenu(page);

		await expect(page.getByRole('menu').getByText(unexported(4))).toBeVisible();
	});

	test('counts a rating as a change', async ({ page }) => {
		await stockShelf(page, ['vodka', 'campari']);

		await stockRatings(page, {
			gimlet: 'like',
		});

		await openShelf(page);

		await expect(getBarBackupButton(page)).toHaveAccessibleDescription(unexported(3));
	});

	test('goes away when you export', async ({ page }) => {
		await stockShelf(page, ['vodka', 'campari', 'lemon-juice']);
		await openShelf(page);
		await expect(getBarBackupButton(page)).toHaveAccessibleDescription(unexported(3));

		await exportBar(page);

		await expect(getBarBackupButton(page)).toHaveAccessibleDescription('');
	});

	test('counts from your last export', async ({ page }) => {
		await stockShelf(page, ['vodka', 'campari', 'lemon-juice']);
		await openShelf(page);
		await exportBar(page);

		for (const name of [/^Gin\b/, /^Lime juice\b/, /^Simple Syrup\b/]) {
			await bottle(page, name).check();
		}

		await expect(getBarBackupButton(page)).toHaveAccessibleDescription(unexported(3));
	});

	test('does not count a bottle ticked and unticked again', async ({ page }) => {
		await stockShelf(page, ['vodka', 'campari', 'lemon-juice']);
		await openShelf(page);
		await exportBar(page);
		await bottle(page, /^Gin\b/).check();
		await bottle(page, /^Gin\b/).uncheck();

		for (const name of [/^Lime juice\b/, /^Simple Syrup\b/, /^Triple Sec\b/]) {
			await bottle(page, name).check();
		}

		await expect(getBarBackupButton(page)).toHaveAccessibleDescription(unexported(3));
	});

	test('still counts from your last export after a reload', async ({ page }) => {
		await stockShelf(page, ['vodka', 'campari', 'lemon-juice']);
		await openShelf(page);
		await exportBar(page);

		for (const name of [/^Gin\b/, /^Lime juice\b/, /^Simple Syrup\b/]) {
			await bottle(page, name).check();
		}

		await expect.poll(() => readSavedShelf(page)).toHaveLength(6);
		await page.reload();

		await expect(getBarBackupButton(page)).toHaveAccessibleDescription(unexported(3));
	});

	test('counts from a bar you imported', async ({ page, browser }) => {
		const file = await exportFrom(page, ['vodka', 'campari', 'lemon-juice']);
		const other = await openOtherBrowser(browser);
		await openShelf(other);
		await importBar(other, file);
		await expect(other.getByText(IMPORTED)).toBeVisible();

		for (const name of [/^Gin\b/, /^Lime juice\b/, /^Simple Syrup\b/]) {
			await bottle(other, name).check();
		}

		await expect(getBarBackupButton(other)).toHaveAccessibleDescription(unexported(3));
	});
});
