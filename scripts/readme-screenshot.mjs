// Regenerate the README shot and the link preview (og:image): `npm run
// screenshot:readme` (builds, previews, shoots). If chromium fails with
// `libnspr4.so`, see .claude/skills/verify/SKILL.md.
//
// Seeds a bar through the app's own import, so every count in the image is
// what the shipped matching computes for this shelf, not a mock-up.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { writeBarFile } from '#lib/business/model/bar-file.ts';
import { LINK_PREVIEW } from '#lib/presentation/utils/link-preview.ts';

const out = 'docs/readme-screenshot.png';
const previewOut = `static${LINK_PREVIEW.path}`;
const baseUrl = 'http://localhost:4173';

const shelf = [
	'gin',
	'vodka',
	'light-rum',
	'bourbon-whiskey',
	'rye-whiskey',
	'tequila',
	'triple-sec',
	'sweet-vermouth',
	'dry-vermouth',
	'campari',
	'aperol',
	'angostura-aromatic-bitters',
	'orange-bitters',
	'lime-juice',
	'lemon-juice',
	'simple-syrup',
	'club-soda',
	'mint',
	'sugar',
	'egg-white',
	'ginger-beer',
	'coffee-liqueur',
	'prosecco',
	'orange-juice',
	'cranberry-juice',
];

/** @type {Map<string, import('#lib/data/type/rating.ts').Rating>} */
const ratings = new Map([
	['aperol-spritz', 'like'],
	['daiquiri', 'like'],
	['margarita', 'like'],
	['moscow-mule', 'like'],
	['cosmopolitan', 'dislike'],
	['americano', 'dislike'],
]);

const bar = writeBarFile(
	{
		shelf,
		ratings,
		ownCocktails: [],
		notes: new Map(),
		party: new Map(),
		madeLog: [],
		runningLow: [],
	},
	Date.now(),
);

/** @param {string} url */
const isServing = (url) =>
	fetch(url).then(
		() => true,
		() => false,
	);

// Or the preview below fails on the port and this shoots a stale server.
if (await isServing(baseUrl)) throw new Error(`${baseUrl} is taken; stop it first`);

// The binary itself, not `npx vite`: kill() must reach the server, not a wrapper.
const server = spawn(join('node_modules', '.bin', 'vite'), ['preview', '--strictPort'], {
	stdio: 'ignore',
});

try {
	while (!(await isServing(baseUrl))) {
		await new Promise((resolve) => setTimeout(resolve, 200));
	}

	const browser = await chromium.launch();

	const context = await browser.newContext({
		viewport: {
			width: 1440,
			height: 1200,
		},
		deviceScaleFactor: 2,
	});

	const page = await context.newPage();
	await page.goto(baseUrl);

	await page
		.getByRole('banner')
		.getByRole('button', {
			name: 'Bar backup',
			exact: true,
		})
		.click();

	const chooser = page.waitForEvent('filechooser');

	// Import bar stays disabled until the bar has loaded, so the click waits for it.
	await page
		.getByRole('menuitem', {
			name: 'Import bar',
		})
		.click();

	await (
		await chooser
	).setFiles({
		name: bar.name,
		mimeType: bar.type,
		buffer: Buffer.from(await bar.arrayBuffer()),
	});

	// A refused file raises a different toast, and this wait times out on it.
	const toast = page.getByText('Bar imported.');
	await toast.waitFor();

	await toast.waitFor({
		state: 'hidden',
	});

	// Photos come from GitHub; wait for the ones on screen.
	await page.waitForFunction(() =>
		[...document.images]
			.filter((image) => image.getBoundingClientRect().top < innerHeight)
			.every((image) => image.complete && image.naturalWidth > 0),
	);

	// The viewport: the headline, Ready now, Buy next and the top of the stats cards. The full page is too tall for a README.
	await page.screenshot({
		path: out,
	});

	// At CSS pixels, not the context's 2×: the service worker precaches static/.
	await page.setViewportSize({
		width: LINK_PREVIEW.width,
		height: LINK_PREVIEW.height,
	});

	await page.screenshot({
		path: previewOut,
		scale: 'css',
	});

	await browser.close();
	console.log(`wrote ${out} and ${previewOut}`);
} finally {
	server.kill();
}
