/* The cocktails on the International Bartenders Association's official list that
   the catalogue has a recipe for, in the association's three groups. Upstream
   tags an older edition of that list, so ours is that one plus what changed. */

import { describe, expect, it } from 'vitest';
import addition from '#lib/data/catalogue/addition.json';
import upstream from '#lib/data/catalogue/catalogue.json';
import { IBA_GROUPS } from '#lib/business/model/iba-cocktail.ts';

const groups: readonly { cocktailIds: readonly string[] }[] = IBA_GROUPS;
const cocktails = [...upstream.cocktails, ...addition.cocktails];
// Tagged, and no longer on the list.
const DROPPED_IDS = ['barracuda', 'golden-dream', 'yellow-bird'];

// On the list and not tagged, or tagged into another group: Lemon drop Martini was New Era.
const CHANGED_GROUPS = {
	'The Unforgettables': ['remember-the-maine'],
	'Contemporary Classics': ['cardinale', 'lemon-drop-martini', 'rabo-de-galo'],
	'New Era Drinks': [
		'gin-basil-smash',
		'jungle-bird',
		'missionarys-downfall',
		'paloma',
		'porn-star-martini',
		'three-dots-and-a-dash',
	],
};

const changedIds = [...DROPPED_IDS, ...Object.values(CHANGED_GROUPS).flat()];

/** A group as upstream tags it, with the changes made. */
function listExpectedIds(group: keyof typeof CHANGED_GROUPS) {
	const taggedIds = cocktails
		.filter(({ tags }) =>
			['IBA Cocktail', group].every((name) => tags.some((tag) => tag.en === name)),
		)
		.map(({ id }) => id)
		.filter((id) => !changedIds.includes(id));

	return [...taggedIds, ...CHANGED_GROUPS[group]].toSorted();
}

// The weekly data update fails here, naming the cocktail, when upstream renames or drops one, or tags one more.
describe('IBA_GROUPS', () => {
	it('holds today’s list in its three groups, each cocktail once', () => {
		expect(groups.map(({ cocktailIds }) => cocktailIds.toSorted())).toEqual([
			listExpectedIds('The Unforgettables'),
			listExpectedIds('Contemporary Classics'),
			listExpectedIds('New Era Drinks'),
		]);
	});

	it('names only cocktails with a recipe', () => {
		const cocktailIds = new Set(cocktails.map(({ id }) => id));

		expect(
			groups.flatMap((group) => group.cocktailIds).filter((id) => !cocktailIds.has(id)),
		).toEqual([]);
	});
});
