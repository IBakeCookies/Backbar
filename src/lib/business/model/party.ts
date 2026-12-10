import type { Cocktail, RecipeLine } from '#lib/data/type/catalogue.ts';
import type { MatchingCatalogue } from '#lib/business/model/matching.ts';
import { sumNumbers } from '#lib/business/utils/sum.ts';
import { matchCocktails } from '#lib/business/model/matching.ts';

type PartyLine = {
	line: RecipeLine;
	servings: number;
};

/** Picks outlive catalogue updates and hand edits: keep every pick of a cocktail the catalogue still has, with whole servings of at least one; the last of a cocktail picked twice wins. */
export function resolveParty(stored: unknown, cocktailIds: ReadonlySet<string>) {
	const party = new Map<string, number>();

	if (!Array.isArray(stored)) return party;

	for (const entry of stored) {
		if (typeof entry !== 'object' || entry === null) continue;

		const { cocktailId, servings } = entry as Record<string, unknown>;

		if (
			typeof cocktailId === 'string' &&
			cocktailIds.has(cocktailId) &&
			typeof servings === 'number' &&
			Number.isInteger(servings) &&
			servings >= 1
		) {
			party.set(cocktailId, servings);
		}
	}

	return party;
}

/** Each bottle the cocktails lack, once, beside the cocktails that lack it, in their order. */
export function findMissingBottles(catalogue: MatchingCatalogue, shelf: ReadonlySet<string>) {
	const lacks = matchCocktails(catalogue, shelf).flatMap(({ cocktailId, missing }) =>
		missing.map((ingredientId) => ({
			ingredientId,
			cocktailId,
		})),
	);

	return new Map(
		[...Map.groupBy(lacks, (lack) => lack.ingredientId)].map(([ingredientId, bottleLacks]) => [
			ingredientId,
			bottleLacks.map((lack) => lack.cocktailId),
		]),
	);
}

/** One total for lines of one unit and optional flag; a range only when one of its lines is. */
function sumPartyLines(partyLines: readonly PartyLine[]) {
	const [{ line: firstLine }] = partyLines;
	const isRange = partyLines.some((partyLine) => partyLine.line.amountMax !== null);

	return {
		amount: sumNumbers(partyLines.map(({ line, servings }) => line.amount * servings)),
		amountMax: isRange
			? sumNumbers(
					partyLines.map(({ line, servings }) => (line.amountMax ?? line.amount) * servings),
				)
			: null,
		unit: firstLine.unit,
		unitPlural: firstLine.unitPlural,
		isOptional: firstLine.isOptional,
	};
}

/** Each ingredient's totals for the picks' servings, one per unit (by its English word) and optional flag, in the picks' order. */
export function sumPartyAmounts(
	picks: readonly {
		cocktail: Pick<Cocktail, 'lines'>;
		servings: number;
	}[],
) {
	const partyLines = picks.flatMap(({ cocktail, servings }) =>
		cocktail.lines.map((line) => ({
			line,
			servings,
		})),
	);

	return new Map(
		[...Map.groupBy(partyLines, ({ line }) => line.ingredientId)].map(
			([ingredientId, ingredientLines]) => [
				ingredientId,
				[
					...Map.groupBy(ingredientLines, ({ line }) =>
						JSON.stringify([line.unit.en, line.isOptional]),
					).values(),
				].map(sumPartyLines),
			],
		),
	);
}
