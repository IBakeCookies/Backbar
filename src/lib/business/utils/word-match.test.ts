/* Matching what a user typed against a name, folded: every word anywhere in it
   for the search, and its start, which puts a picker's names that begin with
   what was typed first. */

import { describe, expect, it } from 'vitest';
import { createStartMatcher, createWordMatcher } from '#lib/business/utils/word-match.ts';

describe('createWordMatcher', () => {
	it.each([
		['old-fashioned', 'Old Fashioned'],
		['old fashioned', 'Benton’s Old-Fashioned'],
		['corpse reviver no 2', 'Corpse Reviver №2'],
		['corpse reviver no. 2', 'Corpse Reviver №2'],
		['corpse reviver no2', 'Corpse Reviver №2'],
		['tuxedo no 2', 'Velvet Tuxedo No. 2'],
	])('finds %o in %o', (query, text) => {
		expect(createWordMatcher(query)(text)).toBe(true);
	});

	it('turns down a text that lacks one of the words', () => {
		expect(createWordMatcher('old-fashioned')('Old Cuban')).toBe(false);
	});
});

describe('createStartMatcher', () => {
	it('holds a text that starts with the query', () => {
		expect(createStartMatcher('mule')('Mule in Paradise')).toBe(true);
	});

	it('turns down a text that holds the query past its start', () => {
		expect(createStartMatcher('mule')('Moscow Mule')).toBe(false);
	});

	it.each([
		['MARGARITA', 'Margarita'],
		['pina', 'Piña Colada'],
		['tommys', 'Tommy’s Margarita'],
		['WEISSER', 'Weißer Rum'],
	])('reads %o as the start of %o, folded', (query, text) => {
		expect(createStartMatcher(query)(text)).toBe(true);
	});

	it('ignores spaces around the query', () => {
		expect(createStartMatcher('  mule ')('Mule in Paradise')).toBe(true);
	});
});
