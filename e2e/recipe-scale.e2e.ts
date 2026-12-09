/* A user making a cocktail for several people sets the servings on its page
   with − and +, and every amount in the recipe is multiplied by them:
   millilitres, dashes, barspoons and leaves alike, while Top up stays Top up.
   Each cocktail's page opens at one serving. In German at /de/cocktail/<id>. */

import { expect, test, type Page } from '@playwright/test';
import { openCocktail, PHOTO_HOST } from '#e2e/cocktail-page.ts';

function getServings(page: Page, name = 'Servings') {
	return page.getByRole('group', {
		name,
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

async function addServings(
	page: Page,
	count: number,
	name = 'More servings',
	group = getServings(page),
) {
	const button = group.getByRole('button', {
		name,
		exact: true,
	});

	// Fails in seconds, not on the click's 60 s timeout, while the stepper is absent.
	await expect(button).toBeVisible();

	for (let index = 0; index < count; index++) {
		await button.click();
	}
}

// Photos come from GitHub; blocked, no test needs the network.
test.beforeEach(async ({ page }) => {
	await page.route(PHOTO_HOST, (route) => route.abort());
});

test('a recipe opens at one serving', async ({ page }) => {
	await openCocktail(page, 'daiquiri', []);

	await expect(getServings(page)).toHaveText('1 serving');
});

test('More servings multiplies every millilitre amount', async ({ page }) => {
	// Daiquiri: 60 ml Light Rum, 22.5 ml Lime juice.
	await openCocktail(page, 'daiquiri', []);

	await addServings(page, 2);

	await expect(getRow(page, 'Light Rum')).toContainText('180 ml');
	await expect(getRow(page, 'Lime juice')).toContainText('67.5 ml');
});

test('the count says how many servings the amounts are for', async ({ page }) => {
	await openCocktail(page, 'daiquiri', []);

	await addServings(page, 2);

	await expect(getServings(page)).toHaveText('3 servings');
});

test('a range scales at both ends', async ({ page }) => {
	// Mojito: 45–60 ml Light Rum.
	await openCocktail(page, 'mojito', []);

	await addServings(page, 1);

	await expect(getRow(page, 'Light Rum')).toContainText('90–120 ml');
});

test('a counted amount scales and turns plural', async ({ page }) => {
	// Old Fashioned: 1 dash Orange bitters.
	await openCocktail(page, 'old-fashioned', []);

	await addServings(page, 1);

	await expect(getRow(page, 'Orange bitters')).toContainText('2 dashes');
});

test('Top up stays Top up', async ({ page }) => {
	await openCocktail(page, 'mojito', []);

	await addServings(page, 1);

	await expect(getRow(page, 'Club soda')).toContainText('Top up');
});

test('Fewer servings takes one away', async ({ page }) => {
	await openCocktail(page, 'daiquiri', []);
	await addServings(page, 2);

	await addServings(page, 1, 'Fewer servings');

	await expect(getRow(page, 'Light Rum')).toContainText('120 ml');
});

test('Fewer servings is off at one serving', async ({ page }) => {
	await openCocktail(page, 'daiquiri', []);

	await expect(
		getServings(page).getByRole('button', {
			name: 'Fewer servings',
			exact: true,
		}),
	).toBeDisabled();
});

test('a similar cocktail opens at one serving', async ({ page }) => {
	await openCocktail(page, 'daiquiri', []);
	await addServings(page, 2);

	await page
		.getByRole('region', {
			name: 'Similar cocktails',
		})
		.getByRole('link')
		.first()
		.click();

	await expect(page).not.toHaveURL(/\/cocktail\/daiquiri$/);
	await expect(getServings(page)).toHaveText('1 serving');
});

test.describe('in German', () => {
	test('the count reads Portionen', async ({ page }) => {
		await page.goto('/de/cocktail/daiquiri');

		await addServings(page, 2, 'Mehr Portionen', getServings(page, 'Portionen'));

		await expect(getServings(page, 'Portionen')).toHaveText('3 Portionen');
	});

	test('a scaled amount keeps the decimal comma', async ({ page }) => {
		await page.goto('/de/cocktail/daiquiri');

		await addServings(page, 2, 'Mehr Portionen', getServings(page, 'Portionen'));

		await expect(getRow(page, 'Limettensaft')).toContainText('67,5 ml');
	});
});
