/* Similar cocktails: the share of families two recipes have in common
   (Jaccard), each ingredient counting as the highest ancestor some recipe
   names; a quarter at least, unless none shares that much. */

import { describe, expect, it } from 'vitest';
import { listSimilarCocktails } from '#lib/business/model/similar-cocktail.ts';

// Spirits is named by no recipe here, so it joins nothing.
const PARENTS: Record<string, string | null> = {
	spirits: null,
	whiskey: 'spirits',
	'bourbon-whiskey': 'whiskey',
	'wheated-bourbon': 'bourbon-whiskey',
	'rye-whiskey': 'whiskey',
	vodka: 'spirits',
	gin: 'spirits',
	'lime-juice': null,
	'simple-syrup': null,
	campari: null,
	'sweet-vermouth': null,
	'club-soda': null,
};

const INGREDIENTS = Object.entries(PARENTS).map(([id, parentId]) => ({
	id,
	parentId,
}));

function cocktail(id: string, name: string, ingredientIds: string[], optionalIds: string[] = []) {
	return {
		id,
		name,
		lines: [
			...ingredientIds.map((ingredientId) => ({
				ingredientId,
				isOptional: false,
			})),
			...optionalIds.map((ingredientId) => ({
				ingredientId,
				isOptional: true,
			})),
		],
	};
}

/** Lists the cocktails similar to the one with id `this`. */
function listSimilar(cocktails: ReturnType<typeof cocktail>[]) {
	return listSimilarCocktails(
		{
			ingredients: INGREDIENTS,
			cocktails,
		},
		'this',
	);
}

function listSimilarIds(cocktails: ReturnType<typeof cocktail>[]) {
	return listSimilar(cocktails).map((similar) => similar.cocktailId);
}

/** Each similar cocktail with what it shares, its score aside. */
function listShared(cocktails: ReturnType<typeof cocktail>[]) {
	return listSimilar(cocktails).map(({ cocktailId, sharedIds }) => ({
		cocktailId,
		sharedIds,
	}));
}

/** This (Gin, Lime juice) beside five cocktails of Gin alone, each sharing half, and `disliked`, which the user dislikes. */
function listSimilarIdsWithDisliked(disliked: ReturnType<typeof cocktail>) {
	return listSimilarCocktails(
		{
			ingredients: INGREDIENTS,
			cocktails: [
				cocktail('this', 'This', ['gin', 'lime-juice']),
				disliked,
				...['bravo', 'charlie', 'delta', 'echo', 'foxtrot'].map((id) => cocktail(id, id, ['gin'])),
			],
		},
		'this',
		new Set([disliked.id]),
	).map((similar) => similar.cocktailId);
}

describe('listSimilarCocktails', () => {
	it('ranks by the share of their ingredients the two have in common', () => {
		// Alpha shares the most (3 of 6), Charlie the largest share (3 of 4).
		expect(
			listSimilarIds([
				cocktail('this', 'This', ['gin', 'lime-juice', 'simple-syrup']),
				cocktail('alpha', 'Alpha', [
					'gin',
					'lime-juice',
					'simple-syrup',
					'campari',
					'sweet-vermouth',
					'club-soda',
				]),
				cocktail('bravo', 'Bravo', ['gin', 'lime-juice']),
				cocktail('charlie', 'Charlie', ['gin', 'lime-juice', 'simple-syrup', 'club-soda']),
			]),
		).toEqual(['charlie', 'bravo', 'alpha']);
	});

	it('gives each the share of families the two have in common', () => {
		// Alpha shares 3 of the 4 either uses, Bravo 2 of 3.
		expect(
			listSimilar([
				cocktail('this', 'This', ['gin', 'lime-juice', 'simple-syrup']),
				cocktail('alpha', 'Alpha', ['gin', 'lime-juice', 'simple-syrup', 'club-soda']),
				cocktail('bravo', 'Bravo', ['gin', 'lime-juice']),
			]),
		).toEqual([
			expect.objectContaining({
				score: 3 / 4,
			}),
			expect.objectContaining({
				score: 2 / 3,
			}),
		]);
	});

	it('leaves out one sharing less than a quarter', () => {
		// Alpha shares 1 of 6, Bravo 2 of 4.
		expect(
			listSimilarIds([
				cocktail('this', 'This', ['gin', 'lime-juice', 'simple-syrup']),
				cocktail('alpha', 'Alpha', ['gin', 'campari', 'sweet-vermouth', 'club-soda']),
				cocktail('bravo', 'Bravo', ['gin', 'lime-juice', 'campari']),
			]),
		).toEqual(['bravo']);
	});

	it('keeps one sharing a quarter', () => {
		expect(
			listSimilarIds([
				cocktail('this', 'This', ['gin', 'lime-juice']),
				cocktail('alpha', 'Alpha', ['gin', 'campari', 'sweet-vermouth']),
				cocktail('bravo', 'Bravo', ['gin', 'lime-juice']),
			]),
		).toEqual(['bravo', 'alpha']);
	});

	it('lists the five most alike, however little they share, when none shares a quarter', () => {
		// Each shares 1 of 6.
		expect(
			listSimilarIds([
				cocktail('this', 'This', ['gin', 'lime-juice', 'simple-syrup']),
				...['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'].map((id) =>
					cocktail(id, id, ['gin', 'campari', 'sweet-vermouth', 'club-soda']),
				),
			]),
		).toEqual(['alpha', 'bravo', 'charlie', 'delta', 'echo']);
	});

	it('leaves the cocktail itself out', () => {
		expect(
			listSimilarIds([cocktail('this', 'This', ['gin']), cocktail('alpha', 'Alpha', ['gin'])]),
		).toEqual(['alpha']);
	});

	it('lists five at most', () => {
		expect(
			listSimilar([
				cocktail('this', 'This', ['gin']),
				...['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'].map((id) =>
					cocktail(id, id, ['gin']),
				),
			]),
		).toHaveLength(5);
	});

	it('breaks a tie by name, in /cocktails’ order', () => {
		// Folded, Écume comes before Fizz; by code point or by id it comes after.
		expect(
			listSimilarIds([
				cocktail('this', 'This', ['gin']),
				cocktail('a-fizz', 'Fizz', ['gin']),
				cocktail('z-ecume', 'Écume', ['gin']),
			]),
		).toEqual(['z-ecume', 'a-fizz']);
	});

	it('names what the two share in this cocktail’s recipe order', () => {
		expect(
			listShared([
				cocktail('this', 'This', ['lime-juice', 'gin', 'simple-syrup']),
				cocktail('alpha', 'Alpha', ['gin', 'lime-juice']),
			]),
		).toEqual([
			{
				cocktailId: 'alpha',
				sharedIds: ['lime-juice', 'gin'],
			},
		]);
	});

	it('counts a variant as the highest ancestor some recipe names', () => {
		// Wheated bourbon's parent Bourbon is named too, but Whiskey is higher.
		expect(
			listShared([
				cocktail('this', 'This', ['wheated-bourbon']),
				cocktail('alpha', 'Alpha', ['bourbon-whiskey']),
				cocktail('bravo', 'Bravo', ['rye-whiskey']),
				cocktail('charlie', 'Charlie', ['whiskey']),
			]),
		).toEqual([
			{
				cocktailId: 'alpha',
				sharedIds: ['whiskey'],
			},
			{
				cocktailId: 'bravo',
				sharedIds: ['whiskey'],
			},
			{
				cocktailId: 'charlie',
				sharedIds: ['whiskey'],
			},
		]);
	});

	it('keeps apart what only a parent no recipe names joins', () => {
		expect(
			listShared([
				cocktail('this', 'This', ['gin', 'lime-juice']),
				cocktail('alpha', 'Alpha', ['vodka', 'lime-juice']),
			]),
		).toEqual([
			{
				cocktailId: 'alpha',
				sharedIds: ['lime-juice'],
			},
		]);
	});

	it('counts two lines of one family once', () => {
		expect(
			listShared([
				cocktail('this', 'This', ['bourbon-whiskey', 'rye-whiskey', 'lime-juice']),
				cocktail('alpha', 'Alpha', ['whiskey', 'lime-juice']),
			]),
		).toEqual([
			{
				cocktailId: 'alpha',
				sharedIds: ['whiskey', 'lime-juice'],
			},
		]);
	});

	it('leaves optional lines out on both sides', () => {
		// Counted, This's would be shared with Alpha, and Bravo's with This.
		expect(
			listShared([
				cocktail('this', 'This', ['gin', 'lime-juice'], ['simple-syrup']),
				cocktail('alpha', 'Alpha', ['gin', 'simple-syrup']),
				cocktail('bravo', 'Bravo', ['gin'], ['lime-juice']),
			]),
		).toEqual([
			{
				cocktailId: 'bravo',
				sharedIds: ['gin'],
			},
			{
				cocktailId: 'alpha',
				sharedIds: ['gin'],
			},
		]);
	});
});

describe('listSimilarCocktails, with a cocktail you dislike', () => {
	it('lists a disliked one in its place, then five you do not dislike', () => {
		// Alpha shares all of This, more than any other.
		expect(listSimilarIdsWithDisliked(cocktail('alpha', 'Alpha', ['gin', 'lime-juice']))).toEqual([
			'alpha',
			'bravo',
			'charlie',
			'delta',
			'echo',
			'foxtrot',
		]);
	});

	it('leaves out a disliked one ranked after the fifth you do not dislike', () => {
		// Zulu shares half, as the five do, but its name comes last.
		expect(listSimilarIdsWithDisliked(cocktail('zulu', 'Zulu', ['gin']))).toEqual([
			'bravo',
			'charlie',
			'delta',
			'echo',
			'foxtrot',
		]);
	});

	it('leaves out a disliked one less alike than the fifth', () => {
		// Alpha shares a third.
		expect(listSimilarIdsWithDisliked(cocktail('alpha', 'Alpha', ['gin', 'campari']))).toEqual([
			'bravo',
			'charlie',
			'delta',
			'echo',
			'foxtrot',
		]);
	});
});
