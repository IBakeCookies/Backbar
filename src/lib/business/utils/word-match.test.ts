/* The start matcher, which puts a picker's names that begin with what was
   typed first: folded, and blind to spaces around the query. */

import { describe, expect, it } from 'vitest';
import { createStartMatcher } from '#lib/business/utils/word-match.ts';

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
