import type { Cocktail } from '#lib/data/type/catalogue.ts';
import { averageNumbers } from '#lib/business/utils/sum.ts';
import { tallyTop } from '#lib/business/utils/tally.ts';
import { getStrength, type Strength } from '#lib/business/model/cocktail-filter.ts';
import { IBA_GROUPS } from '#lib/business/model/iba-cocktail.ts';

// Upstream tags that name a list a cocktail is on, not how it tastes.
const LIST_TAGS = new Set([
	'IBA Cocktail',
	...IBA_GROUPS.map((group) => group.tagName),
	'Classic',
	'Classics',
]);

const TOP_TAG_COUNT = 5;

/** The tags the most cocktails carry, list tags left out; a tag is its English name, which breaks a tie. */
export function rankTags(cocktails: readonly Pick<Cocktail, 'tags'>[]) {
	const tags = cocktails.flatMap((cocktail) =>
		cocktail.tags.filter((tag) => !LIST_TAGS.has(tag.en)),
	);

	return tallyTop(tags, (tag) => tag.en, TOP_TAG_COUNT).map(({ item, count }) => ({
		tag: item,
		count,
	}));
}

/** The average strength, the band it falls in, and each band's share, a non-alcoholic cocktail counted as weak; undefined with no strength to read. */
export function getPreferredStrength(cocktails: readonly Pick<Cocktail, 'abv'>[]) {
	const abvs = cocktails.map((cocktail) => cocktail.abv).filter((abv) => abv !== null);

	if (abvs.length === 0) return undefined;

	const getShare = (...strengths: Strength[]) =>
		abvs.filter((abv) => strengths.includes(getStrength(abv)!)).length / abvs.length;

	const averageAbv = averageNumbers(abvs);
	// Annotated, or the band widens to string in the object below.
	const strength: Strength = getStrength(averageAbv)!;

	return {
		averageAbv,
		strength,
		shares: {
			weak: getShare('non-alcoholic', 'weak'),
			medium: getShare('medium'),
			strong: getShare('strong'),
		},
	};
}
