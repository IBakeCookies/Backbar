import type { Page } from '@playwright/test';

export async function openWithTheme(page: Page, theme: string, address = '/') {
	await page.context().addCookies([
		{
			name: 'theme',
			value: theme,
			url: 'http://localhost:4173',
		},
	]);

	await page.goto(address);
}
