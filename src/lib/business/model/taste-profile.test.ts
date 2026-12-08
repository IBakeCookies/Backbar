/* What the cocktails a user rated say about their taste: the tags they share
   most, and how strong they like them. */

import { describe, expect, it } from 'vitest';
import { getPreferredStrength, rankTags } from '#lib/business/model/taste-profile.ts';

function tag(en: string) {
	return {
		en,
		de: en,
	};
}

function tagged(...names: string[]) {
	return {
		tags: names.map(tag),
	};
}

function getTagNames(cocktails: ReturnType<typeof tagged>[]) {
	return rankTags(cocktails).map((row) => row.tag.en);
}

function rated(...abvs: (number | null)[]) {
	return abvs.map((abv) => ({
		abv,
	}));
}

describe('rankTags', () => {
	it('counts the cocktails that carry each tag', () => {
		expect(rankTags([tagged('Bitter'), tagged('Bitter', 'Sour')])).toEqual([
			{
				tag: tag('Bitter'),
				count: 2,
			},
			{
				tag: tag('Sour'),
				count: 1,
			},
		]);
	});

	it('puts the most shared tag first', () => {
		expect(getTagNames([tagged('Sour'), tagged('Bitter', 'Sour')])).toEqual(['Sour', 'Bitter']);
	});

	it('breaks a tie by the English name, so German shows the same five', () => {
		// German sorts Süß before Zitrusartig.
		const cocktails = [
			{
				tags: [
					{
						en: 'Sweet',
						de: 'Süß',
					},
				],
			},
			{
				tags: [
					{
						en: 'Citrusy',
						de: 'Zitrusartig',
					},
				],
			},
		];

		expect(rankTags(cocktails).map((row) => row.tag.en)).toEqual(['Citrusy', 'Sweet']);
	});

	it('keeps the top five', () => {
		expect(getTagNames([tagged('F', 'E', 'D', 'C', 'B', 'A')])).toEqual(['A', 'B', 'C', 'D', 'E']);
	});

	it('leaves out the tags that name a list, not a taste', () => {
		expect(
			getTagNames([
				tagged(
					'IBA Cocktail',
					'The Unforgettables',
					'Contemporary Classics',
					'New Era Drinks',
					'Classic',
					'Classics',
					'Bitter',
				),
			]),
		).toEqual(['Bitter']);
	});

	it('with no tag, ranks none', () => {
		expect(rankTags([tagged()])).toEqual([]);
	});
});

describe('getPreferredStrength', () => {
	it('averages the strength of the cocktails', () => {
		expect(getPreferredStrength(rated(10, 20, 30))?.averageAbv).toBe(20);
	});

	it('shares the cocktails out over weak, medium and strong', () => {
		expect(getPreferredStrength(rated(10, 15, 25, 30))?.shares).toEqual({
			weak: 0.25,
			medium: 0.25,
			strong: 0.5,
		});
	});

	it('counts a non-alcoholic cocktail as weak', () => {
		expect(getPreferredStrength(rated(0, 25))?.shares).toEqual({
			weak: 0.5,
			medium: 0,
			strong: 0.5,
		});
	});

	it('cuts the bands where the strength filter does: 13 % is weak, 20 % medium', () => {
		expect(getPreferredStrength(rated(13, 13.5, 20, 20.5))?.shares).toEqual({
			weak: 0.25,
			medium: 0.5,
			strong: 0.25,
		});
	});

	it('leaves a cocktail with no strength out of the average', () => {
		expect(getPreferredStrength(rated(null, 10, 20))?.averageAbv).toBe(15);
	});

	it('leaves a cocktail with no strength out of the shares', () => {
		expect(getPreferredStrength(rated(null, 10, 20))?.shares).toEqual({
			weak: 0.5,
			medium: 0.5,
			strong: 0,
		});
	});

	it('with no cocktail, has none', () => {
		expect(getPreferredStrength([])).toBeUndefined();
	});

	it('with no cocktail that has a strength, has none', () => {
		expect(getPreferredStrength(rated(null))).toBeUndefined();
	});
});
