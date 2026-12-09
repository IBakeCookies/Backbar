/* An imported bar replaces the saved shelf and ratings in one go: a write that
   fails partway keeps the whole old bar, never half of each. */

import type { Rating } from '#lib/data/type/rating.ts';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';

// IndexedDB refuses it as a key, so its put() throws partway through the import.
const INVALID_KEY = undefined as unknown as string;

/** A new page load in a browser whose saved bar is Lemon juice, with Negroni disliked. */
async function openBrowserWithABar() {
	globalThis.indexedDB = new IDBFactory();
	vi.resetModules();

	const shelf = await import('#lib/data/repository/shelf-repository.ts');
	const ratings = await import('#lib/data/repository/rating-repository.ts');
	const bar = await import('#lib/data/repository/bar-repository.ts');

	await shelf.$updateShelfIngredient('lemon-juice');
	await ratings.$updateRating('negroni', 'dislike');

	return {
		shelf,
		ratings,
		bar,
	};
}

describe('bar-repository', () => {
	it('replaces the saved shelf with the imported one', async () => {
		const { shelf, bar } = await openBrowserWithABar();

		await bar.$importBar(['gin'], new Map<string, Rating>([['gimlet', 'like']]), []);

		expect(await shelf.$readShelf()).toEqual(['gin']);
	});

	it('replaces the saved ratings with the imported ones', async () => {
		const { ratings, bar } = await openBrowserWithABar();

		await bar.$importBar(['gin'], new Map<string, Rating>([['gimlet', 'like']]), []);

		expect(await ratings.$readRatings()).toEqual([
			{
				cocktailId: 'gimlet',
				rating: 'like',
			},
		]);
	});

	it('keeps the old shelf when a rating fails to write', async () => {
		const { shelf, bar } = await openBrowserWithABar();

		await expect(
			bar.$importBar(
				['gin'],
				new Map<string, Rating>([
					['gimlet', 'like'],
					[INVALID_KEY, 'like'],
				]),
				[],
			),
		).rejects.toThrow();

		expect(await shelf.$readShelf()).toEqual(['lemon-juice']);
	});

	it('keeps the old ratings when a bottle fails to write', async () => {
		const { ratings, bar } = await openBrowserWithABar();

		await expect(
			bar.$importBar(['gin', INVALID_KEY], new Map<string, Rating>([['gimlet', 'like']]), []),
		).rejects.toThrow();

		expect(await ratings.$readRatings()).toEqual([
			{
				cocktailId: 'negroni',
				rating: 'dislike',
			},
		]);
	});

	// The bar file carries the cocktails the user added, and an import replaces them with the rest.
	describe('own cocktails', () => {
		const ML = {
			en: 'ml',
			de: 'ml',
		};

		const BACKBAR_SOUR = {
			id: '0b5a4c1e-6f0e-4f43-9a52-2f1d8c7e3b10',
			name: 'Backbar Sour',
			method: {
				en: 'Shake',
				de: 'Shaken',
			},
			instructions: 'Shake hard with ice and strain into a coupe.',
			lines: [
				{
					ingredientId: 'gin',
					amount: 60,
					unit: ML,
					isOptional: false,
				},
			],
		};

		const SPARE_ROOM_FIZZ = {
			...BACKBAR_SOUR,
			id: 'b1c9e0a2-0d4b-4b55-8f0c-6a7e2d9f4c21',
			name: 'Spare Room Fizz',
		};

		/** The browser with a bar, plus Spare Room Fizz of its own. */
		async function openBrowserWithAnOwnCocktail() {
			const browser = await openBrowserWithABar();
			const ownCocktails = await import('#lib/data/repository/own-cocktail-repository.ts');

			await ownCocktails.$updateOwnCocktail(SPARE_ROOM_FIZZ);

			return {
				...browser,
				ownCocktails,
			};
		}

		it('replaces the saved own cocktails with the imported ones', async () => {
			const { ownCocktails, bar } = await openBrowserWithAnOwnCocktail();

			await bar.$importBar(['gin'], new Map<string, Rating>(), [BACKBAR_SOUR]);

			expect(await ownCocktails.$readOwnCocktails()).toEqual([BACKBAR_SOUR]);
		});

		it('keeps the old own cocktails when a rating fails to write', async () => {
			const { ownCocktails, bar } = await openBrowserWithAnOwnCocktail();

			await expect(
				bar.$importBar(['gin'], new Map<string, Rating>([[INVALID_KEY, 'like']]), [BACKBAR_SOUR]),
			).rejects.toThrow();

			expect(await ownCocktails.$readOwnCocktails()).toEqual([SPARE_ROOM_FIZZ]);
		});
	});
});
