/* On /shelf a user ticks the bottles they own, in one list grouped by kind, and
   the ticks are still there after a reload. A filter box narrows the list and
   Enter ticks the top match; the header says how many cocktails the shelf
   mixes. In German at /de/shelf. */

import { expect, test, type Page } from '@playwright/test';
import { PHONE, WIDE } from '#e2e/cocktail-page.ts';
import { readSavedShelf, refuseStorage, STORAGE_NOTICE } from '#e2e/browser-storage.ts';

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

test('double-clicking a bottle leaves it ticked', async ({ page }) => {
	await page.goto('/shelf');
	await expect(bottle(page, /^Gin\b/)).toBeVisible();

	await bottle(page, /^Gin\b/).dblclick();

	await expect(bottle(page, /^Gin\b/)).toBeChecked();
	await expect.poll(() => readSavedShelf(page)).toEqual(['gin']);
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
		page.getByText('Ouzo', {
			exact: true,
		}),
	).toBeVisible();

	await expect(bottle(page, /^Ouzo\b/)).toHaveCount(0);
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

/* Two open tabs do not undo each other's ticks: a bottle ticked or unticked in
   one tab stays that way when another tab ticks something. A tab shows the
   other's ticks after a reload. */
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
		await refuseStorage(page);
	});

	test('ticks still work', async ({ page }) => {
		await page.goto('/shelf');
		await bottle(page, /^Gin\b/).check();

		await expect(bottle(page, /^Gin\b/)).toBeChecked();
	});

	test('a notice says changes are lost on reload', async ({ page }) => {
		await page.goto('/shelf');

		await expect(page.getByText(STORAGE_NOTICE)).toBeVisible();
	});

	test('the notice shows once, however many ticks fail to save', async ({ page }) => {
		await page.goto('/shelf');
		await bottle(page, /^Gin\b/).check();
		await bottle(page, /^Lime juice\b/).check();
		await expect(bottle(page, /^Lime juice\b/)).toBeChecked();

		// toHaveCount(1) passes on the first notice; give a late second one time to land.
		await page.waitForTimeout(500);

		await expect(page.getByText(STORAGE_NOTICE)).toHaveCount(1);
	});
});

/* The shelf is quicker to scan and to fill. On a wide screen the group cards
   stack in columns with no empty gaps, and in German every count stays clear
   of its arrow. Ticked bottles stand out, and each count is a bare number. The
   filter stays on screen, and its hint names the bottle Enter will tick. On a
   phone, a row of group chips jumps to each group. */
test.describe('Shelf redesign', () => {
	function filterBox(page: Page) {
		return page.getByRole('textbox', {
			name: 'Filter ingredients',
		});
	}

	function groupChips(page: Page) {
		return page.getByRole('navigation', {
			name: 'Groups',
		});
	}

	function readNameWeight(page: Page, name: string) {
		return page
			.getByRole('main')
			.getByText(name, {
				exact: true,
			})
			.evaluate((element) => Number(getComputedStyle(element).fontWeight));
	}

	function readRowBackground(page: Page, name: RegExp) {
		return bottle(page, name).evaluate((input: HTMLInputElement) =>
			[input.closest('li'), ...(input.labels ?? [])]
				.map((element) => {
					const style = getComputedStyle(element as Element);

					return `${style.backgroundColor} ${style.backgroundImage}`;
				})
				.join(),
		);
	}

	test.describe('on a wide screen', () => {
		test.beforeEach(async ({ page }) => {
			await page.setViewportSize(WIDE);
		});

		test('each group card starts right under the card above it', async ({ page }) => {
			await page.goto('/shelf');
			await expect(bottle(page, /^Gin\b/)).toBeVisible();

			const largestGap = await page
				.getByRole('main')
				.getByRole('region')
				.evaluateAll((cards) => {
					const boxes = cards.map((card) => card.getBoundingClientRect());

					return Math.max(
						...boxes.map((box) => {
							const above = boxes.filter(
								(other) =>
									other.bottom <= box.top && other.left < box.right && box.left < other.right,
							);

							return above.length === 0
								? 0
								: box.top - Math.max(...above.map((other) => other.bottom));
						}),
					);
				});

			expect(largestGap).toBeLessThanOrEqual(32);
		});

		test('in German every bottle and its count fit inside its row', async ({ page }) => {
			await page.goto('/de/shelf');
			await expect(bottle(page, /^Passionsfruchtsirup\b/)).toBeVisible();

			const overflowing = await page.getByRole('checkbox').evaluateAll((inputs) =>
				(inputs as HTMLInputElement[])
					.flatMap((input) => [...(input.labels ?? [])])
					.filter((label) => label.scrollWidth > label.clientWidth)
					.map((label) => label.textContent?.trim()),
			);

			expect(overflowing).toEqual([]);
		});

		test('a wide screen shows no group chips', async ({ page }) => {
			await page.goto('/shelf');
			await expect(bottle(page, /^Gin\b/)).toBeVisible();

			await expect(groupChips(page)).toBeHidden();
		});
	});

	test("a bottle's count is a bare number", async ({ page }) => {
		await page.goto('/shelf');

		await expect(
			page.getByRole('listitem').filter({
				has: bottle(page, /^Tequila Blanco\b/),
			}),
		).toHaveText(/^\s*Tequila Blanco\s*\d+\s*$/);
	});

	test('a group card says once that its counts are recipes', async ({ page }) => {
		await page.goto('/shelf');

		await expect(
			page
				.getByRole('region', {
					name: /^Juices\b/,
				})
				.getByText('recipes', {
					exact: true,
				}),
		).toHaveCount(1);
	});

	test('a ticked bottle reads bolder than an unticked one', async ({ page }) => {
		await page.goto('/shelf');
		await bottle(page, /^Lime juice\b/).check();
		const regularWeight = await readNameWeight(page, 'Lemon juice');

		await expect.poll(() => readNameWeight(page, 'Lime juice')).toBeGreaterThan(regularWeight);
	});

	test("a ticked bottle's row is tinted", async ({ page }) => {
		await page.goto('/shelf');
		await bottle(page, /^Lime juice\b/).check();
		// Off the row, so its hover colour is not what gets compared.
		await page.mouse.move(0, 0);
		const untickedBackground = await readRowBackground(page, /^Lemon juice\b/);

		await expect.poll(() => readRowBackground(page, /^Lime juice\b/)).not.toBe(untickedBackground);
	});

	test('the filter stays on screen after scrolling to the bottom', async ({ page }) => {
		await page.goto('/shelf');
		await expect(bottle(page, /^Gin\b/)).toBeVisible();
		await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

		await expect(filterBox(page)).toBeInViewport();
	});

	test.describe('the filter hint', () => {
		test('before typing, the hint says Enter ticks the top match', async ({ page }) => {
			await page.goto('/shelf');

			await expect(page.getByText('Enter ticks the top match.')).toBeVisible();

			// Spaces alone narrow nothing and tick nothing, as an empty filter does.
			await filterBox(page).fill(' ');

			await expect(page.getByText('Enter ticks the top match.')).toBeVisible();
		});

		test('the hint names the bottle Enter will tick', async ({ page }) => {
			await page.goto('/shelf');
			await filterBox(page).fill('gin');

			await expect(page.getByText('Enter ticks Gin.')).toBeVisible();
		});

		test('the hint skips a bottle already on the shelf', async ({ page }) => {
			await page.goto('/shelf');
			await bottle(page, /^Gin\b/).check();
			await filterBox(page).fill('gin');

			await expect(page.getByText('Enter ticks Navy Strength Gin.')).toBeVisible();
		});

		test('the hint goes once every match is on the shelf', async ({ page }) => {
			await page.goto('/shelf');
			await bottle(page, /^Campari\b/).check();
			await filterBox(page).fill('campari');
			await expect(bottle(page, /^Campari\b/)).toBeChecked();

			await expect(page.getByText(/^Enter ticks\b/)).toHaveCount(0);
		});

		test('the hint goes when nothing matches', async ({ page }) => {
			await page.goto('/shelf');
			await filterBox(page).fill('xyz');
			await expect(page.getByText('No ingredient matches.')).toBeVisible();

			await expect(page.getByText(/^Enter ticks\b/)).toHaveCount(0);
		});

		test('the hint goes when only a label matches', async ({ page }) => {
			await page.goto('/shelf');
			await filterBox(page).fill('midori');

			await expect(
				page.getByRole('main').getByText('Midori', {
					exact: true,
				}),
			).toBeVisible();

			await expect(page.getByText(/^Enter ticks\b/)).toHaveCount(0);
		});
	});

	test.describe('on a phone', () => {
		test.beforeEach(async ({ page }) => {
			await page.setViewportSize(PHONE);
		});

		test('a group chip jumps to its group', async ({ page }) => {
			await page.goto('/shelf');
			await expect(bottle(page, /^Gin\b/)).toBeVisible();

			const heading = page
				.getByRole('region', {
					name: /^Bitters\b/,
				})
				.getByRole('heading');

			const chip = groupChips(page).getByRole('link', {
				name: /^Bitters\b/,
			});

			await expect(heading).not.toBeInViewport();
			await expect(chip).toBeVisible();
			await chip.click();

			await expect(heading).toBeInViewport();
		});

		test('a group chip counts the ticked bottles of those its group can tick', async ({ page }) => {
			await page.goto('/shelf');
			await bottle(page, /^Lime juice\b/).check();

			const tickableCount = await page
				.getByRole('region', {
					name: /^Juices\b/,
				})
				.getByRole('checkbox')
				.count();

			await expect(
				groupChips(page).getByRole('link', {
					name: /^Juices\b/,
				}),
			).toHaveText(new RegExp(`^\\s*Juices\\s*1/${tickableCount}\\s*$`));
		});

		test('while filtering, only the groups with a match keep a chip', async ({ page }) => {
			await page.goto('/shelf');
			await filterBox(page).fill('lime juice');
			await expect(bottle(page, /^Lime juice\b/)).toBeVisible();

			await expect(groupChips(page).getByRole('link')).toHaveText([/^\s*Juices\b/]);
		});
	});
});
