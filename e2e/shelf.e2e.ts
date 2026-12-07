/* On /shelf a user ticks the bottles they own, in one list grouped by kind, and
   the ticks are still there after a reload. A filter box narrows the list and
   Enter ticks the top match; the header says how many cocktails the shelf
   mixes. In German at /de/shelf. */

import { expect, test, type Page } from '@playwright/test';
import { readSavedShelf } from '#e2e/shelf-storage.ts';

function bottle(page: Page, name: RegExp) {
	return page.getByRole('checkbox', {
		name,
	});
}

test('a first visit asks what is in your bar', async ({ page }) => {
	await page.goto('/shelf');

	await expect(
		page.getByRole('heading', {
			level: 1,
		}),
	).toHaveText("What's in your bar?");
});

test('a first visit has nothing ticked', async ({ page }) => {
	await page.goto('/shelf');
	await expect(bottle(page, /^Gin\b/)).toBeVisible();

	await expect(
		page.getByRole('checkbox', {
			checked: true,
		}),
	).toHaveCount(0);
});

test('a ticked bottle is still ticked after a reload', async ({ page }) => {
	await page.goto('/shelf');
	await bottle(page, /^Gin\b/).check();
	await expect.poll(() => readSavedShelf(page)).toContain('gin');
	await page.reload();

	await expect(bottle(page, /^Gin\b/)).toBeChecked();
});

test('an unticked bottle stays off the shelf after a reload', async ({ page }) => {
	await page.goto('/shelf');
	await bottle(page, /^Gin\b/).check();
	await expect.poll(() => readSavedShelf(page)).toContain('gin');
	await bottle(page, /^Gin\b/).uncheck();
	await expect.poll(() => readSavedShelf(page)).not.toContain('gin');
	await page.reload();

	await expect(bottle(page, /^Gin\b/)).not.toBeChecked();
});

test('bottles are grouped by kind', async ({ page }) => {
	await page.goto('/shelf');

	await expect(
		page
			.getByRole('region', {
				name: /^Spirits\b/,
			})
			.getByRole('checkbox', {
				name: /^Gin\b/,
			}),
	).toBeVisible();
});

test('ingredients of no kind are grouped under Other', async ({ page }) => {
	await page.goto('/shelf');

	await expect(
		page
			.getByRole('region', {
				name: /^Other\b/,
			})
			.getByRole('checkbox', {
				name: /^Saline solution\b/,
			}),
	).toBeVisible();
});

test('each bottle shows how many recipes name it', async ({ page }) => {
	await page.goto('/shelf');

	await expect(
		page.getByRole('listitem').filter({
			has: bottle(page, /^Tequila Blanco\b/),
		}),
	).toContainText(/\d+ recipes/);
});

test('a family lists its most-used bottle first, so Tequila Blanco comes before Tequila', async ({
	page,
}) => {
	await page.goto('/shelf');
	await expect(bottle(page, /^Tequila Blanco\b/)).toBeVisible();

	const rows = (await page.getByRole('listitem').allTextContents()).map((text) => text.trim());
	const blanco = rows.findIndex((text) => text.startsWith('Tequila Blanco'));
	const tequila = rows.findIndex((text) => /^Tequila\s*\d/.test(text));

	expect(blanco).toBeGreaterThan(-1);

	expect(blanco).toBeLessThan(tequila);
});

test('an ingredient no recipe can use is listed without a checkbox', async ({ page }) => {
	await page.goto('/shelf');
	await expect(bottle(page, /^Saline solution\b/)).toBeVisible();

	await expect(
		page.getByText('Fish sauce', {
			exact: true,
		}),
	).toBeVisible();

	// Not Fish sauce syrup, a tickable sweetener.
	await expect(bottle(page, /^Fish sauce(?! syrup)/)).toHaveCount(0);
});

test('a group header counts the ticked bottles of those it can tick', async ({ page }) => {
	await page.goto('/shelf');
	await bottle(page, /^Lime juice\b/).check();

	// Juices holds Citrus juice, which no recipe can use: it has no checkbox and no count.
	const juices = page.getByRole('region', {
		name: /^Juices\b/,
	});

	const tickableCount = await juices.getByRole('checkbox').count();

	await expect(juices.getByRole('heading')).toHaveText(new RegExp(`1 of ${tickableCount}$`));
});

test('the header counts the bottles on the shelf', async ({ page }) => {
	await page.goto('/shelf');
	await bottle(page, /^Gin\b/).check();

	await expect(page.getByText(/from 1 bottle\b/)).toBeVisible();
});

test('the header says how many cocktails the shelf mixes', async ({ page }) => {
	await page.goto('/shelf');

	// Gin, lime juice and simple syrup make a Gimlet, so the count is above 0.
	for (const name of [/^Gin\b/, /^Lime juice\b/, /^Simple Syrup\b/]) {
		await bottle(page, name).check();
	}

	await expect(
		page.getByRole('heading', {
			level: 1,
		}),
	).toHaveText(/^You can mix [1-9]\d* cocktails?$/);
});

test('the filter narrows the list to matching bottles', async ({ page }) => {
	await page.goto('/shelf');

	await page
		.getByRole('textbox', {
			name: 'Filter ingredients',
		})
		.fill('lime juice');

	await expect(bottle(page, /^Lime juice\b/)).toBeVisible();
	await expect(bottle(page, /^Gin\b/)).toHaveCount(0);
});

test('Enter in the filter ticks only the top match', async ({ page }) => {
	await page.goto('/shelf');

	const filter = page.getByRole('textbox', {
		name: 'Filter ingredients',
	});

	// Gin heads the matches; Old Tom Gin, Sloe gin and Ginger beer follow it.
	await filter.fill('gin');
	await filter.press('Enter');

	await expect(bottle(page, /^Gin\b/)).toBeChecked();

	await expect(
		page.getByRole('checkbox', {
			checked: true,
		}),
	).toHaveCount(1);
});

test('the filter empties once Enter has ticked', async ({ page }) => {
	await page.goto('/shelf');

	const filter = page.getByRole('textbox', {
		name: 'Filter ingredients',
	});

	await filter.fill('lime juice');
	await filter.press('Enter');

	await expect(filter).toHaveValue('');
});

test('the shelf speaks German at /de/shelf', async ({ page }) => {
	await page.goto('/de/shelf');

	await expect(
		page.getByRole('heading', {
			level: 1,
		}),
	).toHaveText('Was steht in deiner Bar?');

	await expect(bottle(page, /^Limettensaft\b/)).toBeVisible();
});

test('the nav leads to the shelf', async ({ page }) => {
	await page.goto('/');

	await page
		.getByRole('navigation')
		.getByRole('link', {
			name: /^Shelf\b/,
		})
		.click();

	await expect(page).toHaveURL(/\/shelf$/);
});

test('the nav counts the bottles on the shelf', async ({ page }) => {
	await page.goto('/shelf');
	await bottle(page, /^Gin\b/).check();

	await expect(
		page.getByRole('navigation').getByRole('link', {
			name: /^Shelf\b/,
		}),
	).toContainText('1');
});

/* Two open tabs no longer undo each other's ticks: a bottle ticked or unticked in
   one tab stays that way when another tab ticks something. A tab still shows the
   other's ticks only after a reload.

   Tests: e2e/shelf.e2e.ts, the two under 'with two tabs open'
   Pins: 'a ticked bottle is still ticked after a reload', 'an unticked bottle
   stays off the shelf after a reload', the three under 'when the browser refuses
   storage'
   Out of scope:
   - Live sync: a tab shows another tab's ticks only once reloaded (the user).
   - #canSave, nothing saved after a failed read: the guard stays; its comment
     ("would wipe the stored one") goes false under per-bottle writes, so it
     changes with them.
   Read before building:
   - src/lib/data/repository/shelf-repository.ts — $updateShelf clears the store
     and rewrites the tab's whole set: the bug.
   - src/lib/data/repository/shelf-repository.test.ts — 'replaces the whole shelf
     on save' and 'saves an emptied shelf' pin the replace-all contract this
     removes: rewrite them for per-bottle writes, red first. The other three stay.
   - src/lib/business/store/shelf-store.svelte.ts — #saveShelf, called by toggle
     and tickFirstMatch, sends the whole set.
   - src/lib/data/AGENTS.md — repository names are `$` + a verb; an upsert is
     $updateX.
   - src/lib/data/storage/indexed-db.ts — withStore resolves on commit.
   Decisions: a tick puts that one bottle's key and an untick deletes it; nothing
   else is written. Rejected read-merge-write of the whole set, because it brings
   back a bottle the other tab unticked. Rejected live sync (the user). */
test.describe('with two tabs open', () => {
	test('a bottle ticked in one tab stays ticked when another tab ticks one', async ({
		page,
		context,
	}) => {
		const otherTab = await context.newPage();
		await page.goto('/shelf');
		await otherTab.goto('/shelf');
		await expect(bottle(page, /^Gin\b/)).toBeVisible();
		await expect(bottle(otherTab, /^Lime juice\b/)).toBeVisible();

		await bottle(page, /^Gin\b/).check();
		await expect.poll(() => readSavedShelf(page)).toContain('gin');
		await bottle(otherTab, /^Lime juice\b/).check();
		await expect.poll(() => readSavedShelf(otherTab)).toContain('lime-juice');
		await page.reload();

		await expect(bottle(page, /^Gin\b/)).toBeChecked();
	});

	test('a bottle unticked in one tab stays off when another tab ticks one', async ({
		page,
		context,
	}) => {
		await page.goto('/shelf');
		await bottle(page, /^Gin\b/).check();
		await expect.poll(() => readSavedShelf(page)).toContain('gin');
		const otherTab = await context.newPage();
		await otherTab.goto('/shelf');
		await expect(bottle(otherTab, /^Gin\b/)).toBeChecked();

		await bottle(page, /^Gin\b/).uncheck();
		await expect.poll(() => readSavedShelf(page)).not.toContain('gin');
		await bottle(otherTab, /^Lime juice\b/).check();
		await expect.poll(() => readSavedShelf(otherTab)).toContain('lime-juice');
		await page.reload();
		// Lime juice ticked proves the shelf has loaded, so Gin's state below is read, not painted.
		await expect(bottle(page, /^Lime juice\b/)).toBeChecked();

		await expect(bottle(page, /^Gin\b/)).not.toBeChecked();
	});
});

test.describe('when the browser refuses storage', () => {
	test.beforeEach(async ({ page }) => {
		await page.addInitScript(() => {
			IDBFactory.prototype.open = () => {
				throw new DOMException('Storage is blocked', 'SecurityError');
			};
		});
	});

	test('ticks still work', async ({ page }) => {
		await page.goto('/shelf');
		await bottle(page, /^Gin\b/).check();

		await expect(bottle(page, /^Gin\b/)).toBeChecked();
	});

	test('a notice says the ticks are lost on reload', async ({ page }) => {
		await page.goto('/shelf');

		await expect(page.getByText(/ticks are lost on reload/)).toBeVisible();
	});

	test('the notice shows once, however many ticks fail to save', async ({ page }) => {
		await page.goto('/shelf');
		await bottle(page, /^Gin\b/).check();
		await bottle(page, /^Lime juice\b/).check();
		await expect(bottle(page, /^Lime juice\b/)).toBeChecked();

		// toHaveCount(1) passes on the first notice; give a late second one time to land.
		await page.waitForTimeout(500);

		await expect(page.getByText(/ticks are lost on reload/)).toHaveCount(1);
	});
});
