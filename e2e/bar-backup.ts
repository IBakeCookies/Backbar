import { readFile } from 'node:fs/promises';
import { expect, type Browser, type Page } from '@playwright/test';
import { PHOTO_HOST } from '#e2e/cocktail-page.ts';

export type BarFile = {
	name: string;
	mimeType: string;
	buffer: Buffer;
};

export const IMPORTED = 'Bar imported.';

export const REFUSED = "Couldn't import that file, so your bar is unchanged.";

/** What the Bar backup button and its menu say from three changes on. */
export const unexported = (count: number) => `${count} changes not exported yet`;

export function bottle(page: Page, name: RegExp) {
	return page.getByRole('checkbox', {
		name,
	});
}

export function getMenuItem(page: Page, name: 'Export bar' | 'Import bar' | 'Share bar') {
	return page.getByRole('menuitem', {
		name,
	});
}

/** In the nav, on every page. */
export function getBarBackupButton(page: Page) {
	return page.getByRole('banner').getByRole('button', {
		name: 'Bar backup',
		exact: true,
	});
}

export async function openBarMenu(page: Page) {
	await getBarBackupButton(page).click();
}

/** /shelf once its list has loaded, so the bar is read and the menu is live. */
export async function openShelf(page: Page) {
	await page.goto('/shelf');
	await expect(bottle(page, /^Gin\b/)).toBeVisible();
}

export async function startExport(page: Page) {
	await openBarMenu(page);
	const download = page.waitForEvent('download');
	await getMenuItem(page, 'Export bar').click();

	return download;
}

/** Exports the bar the page holds and hands back the file, as another browser would receive it. */
export async function exportBar(page: Page): Promise<BarFile> {
	const download = await startExport(page);

	return {
		name: download.suggestedFilename(),
		mimeType: 'application/json',
		buffer: await readFile(await download.path()),
	};
}

export async function importBar(page: Page, file: BarFile) {
	await openBarMenu(page);
	const chooser = page.waitForEvent('filechooser');
	await getMenuItem(page, 'Import bar').click();
	await (await chooser).setFiles(file);
}

/** A page in a second browser: its own storage, nothing shared with `page`. */
export async function openOtherBrowser(browser: Browser) {
	const context = await browser.newContext();
	const page = await context.newPage();
	await page.route(PHOTO_HOST, (route) => route.abort());

	return page;
}

export function jsonFile(content: unknown): BarFile {
	return {
		name: 'bar.json',
		mimeType: 'application/json',
		buffer: Buffer.from(JSON.stringify(content)),
	};
}
