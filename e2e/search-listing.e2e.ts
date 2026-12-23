/* Someone searching for the cocktails they can make finds Backbar with a title
   and a description that say what it does, in English or German, and a link
   to it shared anywhere shows a preview image. Crawlers find every app page in
   both languages through robots.txt and the sitemap, at addresses that answer
   without a redirect. */

import { expect, test, type Page } from '@playwright/test';

// What a crawler reads: the server's HTML, before any script runs.
test.use({
	javaScriptEnabled: false,
});

const APP_PATHS = ['/', '/cocktails', '/shelf', '/party', '/iba', '/contact', '/privacy'];
const getGermanPath = (path: string) => (path === '/' ? '/de' : `/de${path}`);
const getMeta = (page: Page, selector: string) => page.locator(`head meta[${selector}]`);
const getLink = (page: Page, selector: string) => page.locator(`head link[${selector}]`);

async function readSitemapLocations(page: Page) {
	const response = await page.request.get('/sitemap.xml');
	const body = await response.text();

	return [...body.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, loc]) => loc);
}

test.describe('a search result', () => {
	test('names what Backbar does', async ({ page }) => {
		await page.goto('/');

		await expect(page).toHaveTitle(
			'Backbar — The cocktails you can make with the bottles you have',
		);
	});

	test('names what Backbar does in German at /de', async ({ page }) => {
		await page.goto('/de');

		await expect(page).toHaveTitle(
			'Backbar — Die Cocktails, die du mit deinen Flaschen mixen kannst',
		);
	});

	test('describes each app page in its own words', async ({ page }) => {
		const descriptions = new Set<string | null>();

		for (const path of APP_PATHS) {
			await page.goto(path);
			const description = getMeta(page, 'name="description"');

			await expect(description, path).toHaveAttribute('content', /\S/);
			descriptions.add(await description.getAttribute('content'));
		}

		expect(descriptions.size).toBe(APP_PATHS.length);
	});

	test('reads Home as a free web app', async ({ page }) => {
		await page.goto('/');

		const script = page.locator('head script[type="application/ld+json"]');
		await expect(script).toHaveCount(1);

		const jsonLd = JSON.parse((await script.textContent()) ?? '{}');

		expect(jsonLd['@type']).toBe('WebApplication');
		expect(jsonLd.offers.price).toBe('0');
	});
});

test.describe('a page in German', () => {
	test('names its own address as canonical', async ({ page, baseURL }) => {
		await page.goto('/de/cocktails');

		await expect(getLink(page, 'rel="canonical"')).toHaveAttribute(
			'href',
			`${baseURL}/de/cocktails`,
		);
	});

	test('points search engines at its English version', async ({ page, baseURL }) => {
		await page.goto('/de/cocktails');

		await expect(getLink(page, 'hreflang="en"')).toHaveAttribute('href', `${baseURL}/cocktails`);

		await expect(getLink(page, 'hreflang="x-default"')).toHaveAttribute(
			'href',
			`${baseURL}/cocktails`,
		);
	});

	test('names the German Home /de, never the redirecting /de/', async ({ page, baseURL }) => {
		await page.goto('/de');

		await expect(getLink(page, 'rel="canonical"')).toHaveAttribute('href', `${baseURL}/de`);
	});

	test('marks its link preview German', async ({ page }) => {
		await page.goto('/de');

		await expect(getMeta(page, 'property="og:locale"')).toHaveAttribute('content', 'de_DE');
	});
});

test('a shared link shows a preview image', async ({ page, baseURL }) => {
	await page.goto('/');

	const meta = getMeta(page, 'property="og:image"');
	await expect(meta).toHaveAttribute('content', new RegExp(`^${baseURL}/`));

	const response = await page.request.get((await meta.getAttribute('content')) ?? '');
	expect(response.headers()['content-type']).toBe('image/png');
});

test.describe('a crawler', () => {
	test('is sent from robots.txt to the sitemap', async ({ page, baseURL }) => {
		const response = await page.request.get('/robots.txt');

		expect(await response.text()).toContain(`Sitemap: ${baseURL}/sitemap.xml`);
	});

	test('is shut out of no page', async ({ page }) => {
		const response = await page.request.get('/robots.txt');
		expect(response.headers()['content-type']).toContain('text/plain');

		expect(await response.text()).not.toContain('Disallow');
	});

	test('finds every app page in English and German in the sitemap', async ({ page, baseURL }) => {
		const expected = APP_PATHS.flatMap((path) => [
			`${baseURL}${path}`,
			`${baseURL}${getGermanPath(path)}`,
		]);

		expect((await readSitemapLocations(page)).sort()).toEqual(expected.sort());
	});

	test('finds each sitemap entry paired with its other language', async ({ page, baseURL }) => {
		const body = await (await page.request.get('/sitemap.xml')).text();
		const entries = body.match(/<url>[\s\S]*?<\/url>/g) ?? [];
		expect(entries).toHaveLength(APP_PATHS.length * 2);

		for (const entry of entries) {
			const readAlternate = (hreflang: string) =>
				entry.match(new RegExp(`hreflang="${hreflang}" href="([^"]+)"`))?.[1];

			const english = readAlternate('en') ?? '';
			const path = english.slice(baseURL?.length);
			const german = `${baseURL}${getGermanPath(path)}`;

			expect([english, german]).toContain(entry.match(/<loc>(.*?)<\/loc>/)?.[1]);

			expect(readAlternate('de')).toBe(german);
			expect(readAlternate('x-default')).toBe(english);
		}
	});

	test('reaches every sitemap address without a redirect', async ({ page }) => {
		const locs = await readSitemapLocations(page);
		expect(locs.length).toBeGreaterThan(0);

		for (const loc of locs) {
			const response = await page.request.get(loc, {
				maxRedirects: 0,
			});

			expect(response.status(), loc).toBe(200);
		}
	});
});
