/* A user installs Backbar on their phone from the browser's menu, and the app
   opens in the language they installed it in. With no connection it still
   opens, every page included, from the cocktails and the shelf already in the
   browser. */

import { expect, test, type Page } from '@playwright/test';
import { getCard, getList, PHOTO_HOST, READY_GIMLET } from '#e2e/cocktail-page.ts';
import { stockShelf } from '#e2e/browser-storage.ts';

test.use({
	serviceWorkers: 'allow',
	// The headless shell skips Chrome's install check and reports nothing; full Chrome runs it.
	channel: 'chromium',
});

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

/** Loads the page through an activated worker, as every launch after the first; fails in seconds while there is none. */
async function waitForServiceWorker(page: Page) {
	// Polled, not `waitForFunction`: that resolves on an async predicate's promise, which is truthy.
	await expect
		.poll(
			() =>
				page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state),
			{
				timeout: 10_000,
			},
		)
		.toBe('activated');

	// A page loaded while the worker installed can stay outside it; a reload goes through it.
	await page.reload();
}

/** The manifest this page links, fetched the way a browser installing it would. */
async function readManifest(page: Page) {
	const href = await page.locator('link[rel="manifest"]').getAttribute('href', {
		timeout: 5_000,
	});

	const url = new URL(href ?? '', page.url());

	const manifest = (await (await page.request.get(url.href)).json()) as {
		start_url: string;
	};

	return {
		url,
		manifest,
	};
}

async function readStartPath(page: Page) {
	const { url, manifest } = await readManifest(page);

	return new URL(manifest.start_url, url).pathname;
}

test.describe('installing', () => {
	test('the browser can install Backbar', async ({ page }) => {
		await page.goto('/');

		const session = await page.context().newCDPSession(page);
		const { installabilityErrors } = await session.send('Page.getInstallabilityErrors');

		// Every Playwright context is incognito, which a visitor's browser is not.
		expect(
			installabilityErrors
				.map(({ errorId }) => errorId)
				.filter((errorId) => errorId !== 'in-incognito'),
		).toEqual([]);
	});

	test('installed from English pages, it opens on Home', async ({ page }) => {
		await page.goto('/cocktails');

		expect(await readStartPath(page)).toBe('/');
	});

	test('installed from German pages, it opens on the German Home', async ({ page }) => {
		await page.goto('/de/cocktails');

		expect(await readStartPath(page)).toBe('/de');
	});

	test('after switching to German, it installs in German', async ({ page }) => {
		await page.goto('/cocktails');

		await page
			.getByRole('button', {
				name: 'Switch language',
			})
			.click();

		await page
			.getByRole('menuitemradio', {
				name: 'Deutsch',
			})
			.click();

		await expect(page).toHaveURL(/\/de\/cocktails$/);

		expect(await readStartPath(page)).toBe('/de');
	});

	test('on an iPhone, the home-screen icon is Backbar’s', async ({ page }) => {
		await page.goto('/');

		const href = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href', {
			timeout: 5_000,
		});

		const icon = await page.request.get(new URL(href ?? '', page.url()).href);

		expect(icon.headers()['content-type']).toBe('image/png');
	});
});

test.describe('with no connection', () => {
	test('Home opens and shows what you can make', async ({ page, context }) => {
		await stockShelf(page, READY_GIMLET);
		await page.goto('/');
		await waitForServiceWorker(page);

		await context.setOffline(true);
		await page.reload();

		await expect(getCard(page, 'Gimlet', getList(page, /^Ready now\b/))).toBeVisible();
	});

	test('the nav still moves between pages', async ({ page, context }) => {
		await stockShelf(page, READY_GIMLET);
		await page.goto('/');
		await waitForServiceWorker(page);

		await context.setOffline(true);

		await page
			.getByRole('navigation')
			.getByRole('link', {
				name: /^Cocktails\b/,
			})
			.click();

		await expect(page).toHaveURL(/\/cocktails$/);
		await expect(getCard(page, 'Gimlet')).toBeVisible();
	});

	test('a page you never opened still opens', async ({ page, context }) => {
		await page.goto('/');
		await waitForServiceWorker(page);

		await context.setOffline(true);
		await page.goto('/cocktail/margarita');

		await expect(
			page.getByRole('heading', {
				level: 1,
				name: 'Margarita',
			}),
		).toBeVisible();
	});

	test('a German page you never opened arrives in German', async ({ page, context }) => {
		await page.goto('/de');
		await waitForServiceWorker(page);

		await context.setOffline(true);
		const response = await page.goto('/de/cocktails');

		// The raw response, so the copy is German before a line of script runs.
		expect(await response?.text()).toContain('lang="de"');
	});
});

test('back online, a theme picked offline paints from the first frame', async ({
	page,
	context,
}) => {
	await page.goto('/');
	await waitForServiceWorker(page);

	await context.setOffline(true);
	await page.reload();

	await page
		.getByRole('button', {
			name: 'Switch theme',
		})
		.click();

	await page
		.getByRole('menuitemradio', {
			name: 'Terminal',
		})
		.click();

	await context.setOffline(false);
	const response = await page.reload();

	// A cached copy carries the theme it was stored with; only the live page is stamped with the cookie.
	expect(await response?.text()).toMatch(/<html[^>]*class="[^"]*\bterminal\b/);
});
