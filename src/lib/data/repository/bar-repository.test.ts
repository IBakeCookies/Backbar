/* An imported bar replaces the saved shelf, ratings, own cocktails, notes,
   party list and made log in one go: a write that fails partway keeps the
   whole old bar, never half of each. */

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

		await bar.$importBar(
			['gin'],
			new Map<string, Rating>([['gimlet', 'like']]),
			[],
			new Map(),
			new Map(),
			[],
		);

		expect(await shelf.$readShelf()).toEqual(['gin']);
	});

	it('replaces the saved ratings with the imported ones', async () => {
		const { ratings, bar } = await openBrowserWithABar();

		await bar.$importBar(
			['gin'],
			new Map<string, Rating>([['gimlet', 'like']]),
			[],
			new Map(),
			new Map(),
			[],
		);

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
				new Map(),
				new Map(),
				[],
			),
		).rejects.toThrow();

		expect(await shelf.$readShelf()).toEqual(['lemon-juice']);
	});

	it('keeps the old ratings when a bottle fails to write', async () => {
		const { ratings, bar } = await openBrowserWithABar();

		await expect(
			bar.$importBar(
				['gin', INVALID_KEY],
				new Map<string, Rating>([['gimlet', 'like']]),
				[],
				new Map(),
				new Map(),
				[],
			),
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

			await bar.$importBar(
				['gin'],
				new Map<string, Rating>(),
				[BACKBAR_SOUR],
				new Map(),
				new Map(),
				[],
			);

			expect(await ownCocktails.$readOwnCocktails()).toEqual([BACKBAR_SOUR]);
		});

		it('keeps the old own cocktails when a rating fails to write', async () => {
			const { ownCocktails, bar } = await openBrowserWithAnOwnCocktail();

			await expect(
				bar.$importBar(
					['gin'],
					new Map<string, Rating>([[INVALID_KEY, 'like']]),
					[BACKBAR_SOUR],
					new Map(),
					new Map(),
					[],
				),
			).rejects.toThrow();

			expect(await ownCocktails.$readOwnCocktails()).toEqual([SPARE_ROOM_FIZZ]);
		});
	});

	// The bar file carries the user's notes, and an import replaces them with the rest.
	describe('notes', () => {
		/** The browser with a bar, plus a note on Negroni. */
		async function openBrowserWithANote() {
			const browser = await openBrowserWithABar();
			const notes = await import('#lib/data/repository/note-repository.ts');

			await notes.$updateNote('negroni', 'Too bitter.');

			return {
				...browser,
				notes,
			};
		}

		it('replaces the saved notes with the imported ones', async () => {
			const { notes, bar } = await openBrowserWithANote();

			await bar.$importBar(
				['gin'],
				new Map<string, Rating>(),
				[],
				new Map([['gimlet', 'Less sugar.']]),
				new Map(),
				[],
			);

			expect(await notes.$readNotes()).toEqual([
				{
					cocktailId: 'gimlet',
					note: 'Less sugar.',
				},
			]);
		});

		it('keeps the old notes when a rating fails to write', async () => {
			const { notes, bar } = await openBrowserWithANote();

			await expect(
				bar.$importBar(
					['gin'],
					new Map<string, Rating>([[INVALID_KEY, 'like']]),
					[],
					new Map([['gimlet', 'Less sugar.']]),
					new Map(),
					[],
				),
			).rejects.toThrow();

			expect(await notes.$readNotes()).toEqual([
				{
					cocktailId: 'negroni',
					note: 'Too bitter.',
				},
			]);
		});
	});

	// The bar file carries the party list, and an import replaces it with the rest. Brief: e2e/party-list.e2e.ts.
	describe('party list', () => {
		/** The browser with a bar, plus Negroni on the party list for two. */
		async function openBrowserWithAParty() {
			const browser = await openBrowserWithABar();
			const party = await import('#lib/data/repository/party-repository.ts');

			await party.$updatePartyPick('negroni', 2);

			return {
				...browser,
				party,
			};
		}

		it('replaces the saved party list with the imported one', async () => {
			const { party, bar } = await openBrowserWithAParty();

			await bar.$importBar(
				['gin'],
				new Map<string, Rating>(),
				[],
				new Map(),
				new Map([['gimlet', 3]]),
				[],
			);

			expect(await party.$readParty()).toEqual([
				{
					cocktailId: 'gimlet',
					servings: 3,
				},
			]);
		});

		it('keeps the old party list when a rating fails to write', async () => {
			const { party, bar } = await openBrowserWithAParty();

			await expect(
				bar.$importBar(
					['gin'],
					new Map<string, Rating>([[INVALID_KEY, 'like']]),
					[],
					new Map(),
					new Map([['gimlet', 3]]),
					[],
				),
			).rejects.toThrow();

			expect(await party.$readParty()).toEqual([
				{
					cocktailId: 'negroni',
					servings: 2,
				},
			]);
		});
	});

	// The bar file carries the log, and an import replaces it with the rest. Brief: e2e/made-it-log.e2e.ts.
	describe('made log', () => {
		const GIMLET_MADE = {
			id: 'a1',
			cocktailId: 'gimlet',
			madeAt: 1_796_900_000_000,
		};

		/** The browser with a bar, plus Negroni made once. */
		async function openBrowserWithALog() {
			const browser = await openBrowserWithABar();
			const log = await import('#lib/data/repository/made-repository.ts');

			await log.$createMadeEntry({
				id: 'b1',
				cocktailId: 'negroni',
				madeAt: 1_796_800_000_000,
			});

			return {
				...browser,
				log,
			};
		}

		it('replaces the saved log with the imported one', async () => {
			const { log, bar } = await openBrowserWithALog();

			await bar.$importBar(['gin'], new Map<string, Rating>(), [], new Map(), new Map(), [
				GIMLET_MADE,
			]);

			expect(await log.$readMadeLog()).toEqual([GIMLET_MADE]);
		});

		it('keeps the old log when a rating fails to write', async () => {
			const { log, bar } = await openBrowserWithALog();

			await expect(
				bar.$importBar(
					['gin'],
					new Map<string, Rating>([[INVALID_KEY, 'like']]),
					[],
					new Map(),
					new Map(),
					[GIMLET_MADE],
				),
			).rejects.toThrow();

			expect(await log.$readMadeLog()).toEqual([
				{
					id: 'b1',
					cocktailId: 'negroni',
					madeAt: 1_796_800_000_000,
				},
			]);
		});
	});
});
