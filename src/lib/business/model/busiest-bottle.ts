import type { MatchingCatalogue } from '#lib/business/model/matching.ts';
import { tallyTop } from '#lib/business/utils/tally.ts';
import { matchCocktails } from '#lib/business/model/matching.ts';

const ROW_CAP = 5;

/** The shelf bottles that fill a required line in the most ready cocktails, each with how many. */
export function rankBusiestBottles(catalogue: MatchingCatalogue, shelf: ReadonlySet<string>) {
	const bottleIds = matchCocktails(catalogue, shelf).flatMap((match, index) => {
		if (match.missing.length > 0) return [];

		const { lines } = catalogue.cocktails[index];

		const filledIds = match.lines
			.filter((line, lineIndex) => !lines[lineIndex].isOptional)
			.map((line) => line.filledBy)
			.filter((id) => id !== null);

		return [...new Set(filledIds)];
	});

	return tallyTop(bottleIds, (id) => id, ROW_CAP).map(({ item, count }) => ({
		ingredientId: item,
		cocktailCount: count,
	}));
}
