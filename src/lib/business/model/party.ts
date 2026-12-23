import type { Cocktail, RecipeLine, TranslatableName } from '#lib/data/type/catalogue.ts';
import type { MatchingCatalogue } from '#lib/business/model/matching.ts';
import { sumNumbers } from '#lib/business/utils/sum.ts';
import { ASSUMED_INGREDIENT_ID, matchCocktails } from '#lib/business/model/matching.ts';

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

/** The ingredients of the cocktails' optional lines the shelf does not fill, stand-ins counted and Water assumed. */
export function findUnfilledOptionalIds(catalogue: MatchingCatalogue, shelf: ReadonlySet<string>) {
	const matches = matchCocktails(catalogue, shelf);

	return new Set(
		catalogue.cocktails.flatMap((cocktail, index) =>
			cocktail.lines
				.filter(
					(line, lineIndex) =>
						line.isOptional &&
						line.ingredientId !== ASSUMED_INGREDIENT_ID &&
						matches[index].lines[lineIndex].filledBy === null,
				)
				.map((line) => line.ingredientId),
		),
	);
}

/** The ingredients of the cocktails' lines that a bottle running low fills, as itself or as a stand-in. */
export function findRunningLowIds(
	catalogue: MatchingCatalogue,
	shelf: ReadonlySet<string>,
	runningLowIds: ReadonlySet<string>,
) {
	return new Set(
		matchCocktails(catalogue, shelf)
			.flatMap((match) => match.lines)
			.filter(({ filledBy }) => filledBy !== null && runningLowIds.has(filledBy))
			.map((line) => line.ingredientId),
	);
}

/** The picks' servings per glass or per method, keyed by its English word; a pick without one is left out. */
export function countPartyServings(
	picks: readonly {
		cocktail: Pick<Cocktail, 'glass' | 'method'>;
		servings: number;
	}[],
	field: 'glass' | 'method',
) {
	const counts = new Map<
		string,
		{
			name: TranslatableName;
			count: number;
		}
	>();

	for (const { cocktail, servings } of picks) {
		const name = cocktail[field];

		if (name === null) continue;

		counts.set(name.en, {
			name,
			count: (counts.get(name.en)?.count ?? 0) + servings,
		});
	}

	return counts;
}

/** The picks with a garnish, in their order, each beside it. */
export function listPartyGarnishes<PartyPick extends { cocktail: Pick<Cocktail, 'garnish'> }>(
	picks: readonly PartyPick[],
) {
	return picks.flatMap((pick) =>
		pick.cocktail.garnish === null
			? []
			: [
					{
						...pick,
						garnish: pick.cocktail.garnish,
					},
				],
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
