/* A user shares their bar as a link from the nav's bar menu, so friends see
   what it makes before they come over. A friend who opens the link uses the
   whole app but Import bar on that shelf, under a banner with a way back to
   their own bar; nothing they do is saved, and their own bar is untouched. */

import { expect, test, type Page } from '@playwright/test';
import {
	readSavedParty,
	readSavedShelf,
	STORAGE_NOTICE,
	stockRatings,
	stockShelf,
} from '#e2e/browser-storage.ts';
import {
	bottle,
	getBarBackupButton,
	getMenuItem,
	openBarMenu,
	openOtherBrowser,
	openShelf,
} from '#e2e/bar-backup.ts';
import {
	getCard,
	getList,
	getReadyNames,
	getShelfLink,
	PHOTO_HOST,
	READY_GIMLET,
} from '#e2e/cocktail-page.ts';

const COPIED = 'Link to your bar copied.';
const NOT_SHARED = "Couldn't share the link to your bar.";
// The link a host with READY_GIMLET shares: it makes Gimlet and Tom Macy's Gimlet.
const SHARED_GIMLET = `/#shelf=${READY_GIMLET.join('&shelf=')}`;
// Makes Daiquiri, and no Gimlet without gin.
const OWN_DAIQUIRI = ['light-rum', 'lime-juice', 'simple-syrup'];
const SHARED_DAIQUIRI = `/#shelf=${OWN_DAIQUIRI.join('&shelf=')}`;

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

function getSharedBanner(page: Page, text = "You're looking at a shared bar.") {
	return page.getByText(text);
}

function getLiked(page: Page, name: string) {
	return getList(page, /^Liked$/).getByRole('link', {
		name,
	});
}

function getReadyCard(page: Page, name: string) {
	return getCard(page, name, getList(page, /^Ready now\b/));
}

/** The bottles a shared link carries, sorted. */
function readLinkShelf(link: URL) {
	return new URLSearchParams(link.hash.slice(1)).getAll('shelf').toSorted();
}

/** The link the clipboard holds, once Share bar has copied it. */
async function readCopiedLink(page: Page) {
	const read = () => page.evaluate(() => navigator.clipboard.readText());
	await expect.poll(read).toContain('shelf=');

	return new URL(await read());
}

async function shareBar(page: Page) {
	await openBarMenu(page);
	const share = getMenuItem(page, 'Share bar');
	// Fails in seconds, not on the click's timeout, while the item is absent.
	await expect(share).toBeVisible();
	await share.click();
}

test.describe('Share bar', () => {
	test.use({
		permissions: ['clipboard-read', 'clipboard-write'],
	});

	test('copies a link to your bar', async ({ page }) => {
		await stockShelf(page, READY_GIMLET);
		await openShelf(page);

		await shareBar(page);

		await expect.soft(page.getByText(COPIED)).toBeVisible();
		const link = await readCopiedLink(page);
		expect.soft(link.origin).toBe(new URL(page.url()).origin);
		expect.soft(link.pathname).toBe('/');
		// The bottles stay out of the query, which would carry them to the server.
		expect.soft(link.search).toBe('');
		expect.soft(readLinkShelf(link)).toEqual(READY_GIMLET.toSorted());
	});

	test('opens the share sheet where the browser has one', async ({ page }) => {
		// Headless Chromium has no share sheet; this one keeps what it was handed.
		await page.addInitScript(() => {
			Object.assign(navigator, {
				canShare: () => true,
				share: async ({ url = '' }: ShareData) => {
					document.documentElement.dataset.sharedUrl = url;
				},
			});
		});

		await stockShelf(page, READY_GIMLET);
		await openShelf(page);

		await shareBar(page);

		await expect(page.locator('html')).toHaveAttribute('data-shared-url', /shelf=/);
		const link = new URL((await page.locator('html').getAttribute('data-shared-url')) ?? '');
		expect.soft(link.pathname).toBe('/');
		expect.soft(readLinkShelf(link)).toEqual(READY_GIMLET.toSorted());
	});

	test('says so when it cannot copy the link', async ({ page }) => {
		// As on a plain-http address, or with the clipboard refused.
		await page.addInitScript(() => {
			Clipboard.prototype.writeText = () =>
				Promise.reject(new DOMException('Write permission denied.', 'NotAllowedError'));
		});

		await stockShelf(page, READY_GIMLET);
		await openShelf(page);

		await shareBar(page);

		await expect.soft(page.getByText(NOT_SHARED)).toBeVisible();
		await expect.soft(page.getByText(COPIED)).toBeHidden();
	});

	test('shares a link from the German page that opens the bar in German', async ({
		page,
		browser,
	}) => {
		await stockShelf(page, READY_GIMLET);
		await page.goto('/de/shelf');
		// Not /^Gin\b/: "Gin mit Tucupi-Infusion" matches that in German.
		await expect(bottle(page, /^Gin\s+\d+$/)).toBeVisible();

		await page
			.getByRole('banner')
			.getByRole('button', {
				name: 'Bar-Sicherung',
				exact: true,
			})
			.click();

		const share = page.getByRole('menuitem', {
			name: 'Bar teilen',
		});

		await expect(share).toBeVisible();
		await share.click();

		await expect.soft(page.getByText('Link zu deiner Bar kopiert.')).toBeVisible();
		const link = await readCopiedLink(page);
		expect.soft(link.pathname).toMatch(/^\/de\/?$/);

		const friend = await openOtherBrowser(browser);
		await friend.goto(link.href);

		await expect.soft(getSharedBanner(friend, 'Du siehst dir eine geteilte Bar an.')).toBeVisible();

		await expect
			.soft(
				friend.getByRole('link', {
					name: 'Zurück zu meiner Bar',
				}),
			)
			.toBeVisible();
	});
});

test.describe('A shared bar', () => {
	test('shows a friend new to Backbar what your bar makes, page to page, until they reload', async ({
		page,
	}) => {
		await page.goto(SHARED_GIMLET);

		await expect(getSharedBanner(page)).toBeVisible();
		await expect.soft(getReadyNames(page)).toHaveText(['Gimlet', 'Tom Macy’s Gimlet']);
		// Nothing is saved on a visit, so nothing warns about saving or asks for an export.
		await expect.soft(page.getByText(STORAGE_NOTICE)).toBeHidden();
		await expect.soft(getBarBackupButton(page)).toHaveAccessibleDescription('');

		await getShelfLink(page).click();

		await expect.soft(bottle(page, /^Gin\b/)).toBeChecked();
		await expect.soft(getSharedBanner(page)).toBeVisible();

		// Home, then Back to the link's own address: only the hash changes, and its bar is on screen already.
		await bottle(page, /^Lime juice\b/).uncheck();
		await page.goBack();

		await page
			.getByRole('navigation', {
				name: 'Main',
			})
			.getByRole('link', {
				name: 'Home',
			})
			.click();

		await expect(page).toHaveURL('/');
		await page.goBack();
		await getShelfLink(page).click();

		await expect.soft(bottle(page, /^Gin\b/)).toBeChecked();
		await expect.soft(bottle(page, /^Lime juice\b/)).not.toBeChecked();

		await page.reload();

		await expect.soft(bottle(page, /^Gin\b/)).not.toBeChecked();
		await expect.soft(getSharedBanner(page)).toBeHidden();

		// The link's address again, now with the friend's own bar on screen.
		await page.goBack();

		await expect.soft(getSharedBanner(page)).toBeVisible();
		await expect.soft(getReadyNames(page)).toHaveText(['Gimlet', 'Tom Macy’s Gimlet']);
	});

	test("keeps a friend's own bar as it was, and gives it back", async ({ page }) => {
		await stockShelf(page, OWN_DAIQUIRI);

		await stockRatings(page, {
			daiquiri: 'like',
		});

		await page.goto(SHARED_GIMLET);

		await expect(getSharedBanner(page)).toBeVisible();
		await expect.soft(getReadyNames(page)).toHaveText(['Gimlet', 'Tom Macy’s Gimlet']);
		await expect.soft(getLiked(page, 'Daiquiri')).toBeHidden();

		// A party pick and an untick, for the visit only: the friend's own Daiquiri still needs lime juice.
		await getReadyCard(page, 'Gimlet')
			.getByRole('button', {
				name: 'Add to party: Gimlet',
				exact: true,
			})
			.click();

		await getShelfLink(page).click();
		await bottle(page, /^Lime juice\b/).uncheck();

		// An import on a visit would not be saved.
		await openBarMenu(page);
		await expect.soft(getMenuItem(page, 'Import bar')).toBeDisabled();
		await page.keyboard.press('Escape');

		await page
			.getByRole('link', {
				name: 'Back to my bar',
			})
			.click();

		await expect.soft(getSharedBanner(page)).toBeHidden();
		await expect.soft(getLiked(page, 'Daiquiri')).toBeVisible();
		await expect.soft(getReadyCard(page, 'Gimlet')).toBeHidden();
		expect.soft(await readSavedShelf(page)).toEqual(OWN_DAIQUIRI);
		expect.soft(await readSavedParty(page)).toEqual([]);
	});

	test('shows in a tab that already has Home open', async ({ page }) => {
		await stockShelf(page, OWN_DAIQUIRI);
		await page.goto('/');
		await expect(getReadyCard(page, 'Daiquiri')).toBeVisible();

		// As in the address bar: only the hash differs, so the browser loads no page.
		await page.goto(SHARED_GIMLET);

		await expect(getSharedBanner(page)).toBeVisible();
		await expect.soft(getReadyNames(page)).toHaveText(['Gimlet', 'Tom Macy’s Gimlet']);
		expect.soft(await readSavedShelf(page)).toEqual(OWN_DAIQUIRI);

		// Another host's link, during the visit.
		await page.goto(SHARED_DAIQUIRI);

		await expect.soft(getReadyCard(page, 'Daiquiri')).toBeVisible();
		await expect.soft(getReadyCard(page, 'Gimlet')).toBeHidden();
		await expect.soft(getSharedBanner(page)).toBeVisible();
	});
});
