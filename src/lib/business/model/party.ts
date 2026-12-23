import type {
	Cocktail,
	Ingredient,
	RecipeLine,
	TranslatableName,
} from '#lib/data/type/catalogue.ts';
import { sumNumbers } from '#lib/business/utils/sum.ts';
import { listBatches } from '#lib/business/model/batch.ts';
import { ASSUMED_INGREDIENT_ID, matchCocktails } from '#lib/business/model/matching.ts';

type PartyPick = {
	cocktail: Cocktail;
	servings: number;
};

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

/** The picks' servings per glass or per method, keyed by its English word; a pick without one is left out. */
function countServings(picks: readonly PartyPick[], field: 'glass' | 'method') {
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
function sumPartyAmounts(picks: readonly PartyPick[]) {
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

/**
 * What the party takes, every list in the picks' order: each pick beside the bottles it lacks;
 * each bottle to buy beside the picks that lack it and the totals they need; each ingredient's
 * totals, each saying where its bottle stands; and the glasses, methods, garnishes and batches.
 */
export function planParty(
	picks: readonly PartyPick[],
	{
		ingredients,
		shelf,
		runningLowIds,
	}: {
		ingredients: readonly Ingredient[];
		shelf: ReadonlySet<string>;
		runningLowIds: ReadonlySet<string>;
	},
) {
	const matches = matchCocktails(
		{
			ingredients,
			cocktails: picks.map((pick) => pick.cocktail),
		},
		shelf,
	);

	const missingById = new Map(matches.map((match) => [match.cocktailId, match.missing]));

	const plannedPicks = picks.map((pick) => ({
		...pick,
		missing: missingById.get(pick.cocktail.id)!,
	}));

	const missingIds = new Set(plannedPicks.flatMap((pick) => pick.missing));
	const filledLines = matches.flatMap((match) => match.lines);

	const unfilledOptionalIds = new Set(
		filledLines
			.filter(
				({ line, filledBy }) =>
					line.isOptional && line.ingredientId !== ASSUMED_INGREDIENT_ID && filledBy === null,
			)
			.map(({ line }) => line.ingredientId),
	);

	// By the bottle that fills the line: a low Lemon is what makes Lemon juice.
	const lowIds = new Set(
		filledLines
			.filter(({ filledBy }) => filledBy !== null && runningLowIds.has(filledBy))
			.map(({ line }) => line.ingredientId),
	);

	function getStatus(ingredientId: string, isOptional: boolean) {
		if (missingIds.has(ingredientId)) return 'buy';

		if (isOptional && unfilledOptionalIds.has(ingredientId)) return 'notOnShelf';

		return lowIds.has(ingredientId) ? 'runningLow' : 'onShelf';
	}

	const amounts = new Map(
		[...sumPartyAmounts(picks)].map(([ingredientId, totals]) => [
			ingredientId,
			totals.map((total) => ({
				...total,
				status: getStatus(ingredientId, total.isOptional),
			})),
		]),
	);

	return {
		picks: plannedPicks,
		missingBottles: new Map(
			[...missingIds].map((ingredientId) => {
				const lackingPicks = plannedPicks.filter((pick) => pick.missing.includes(ingredientId));

				return [
					ingredientId,
					{
						cocktailNames: lackingPicks.map((pick) => pick.cocktail.name),
						totals: sumPartyAmounts(lackingPicks)
							.get(ingredientId)!
							.filter((total) => !total.isOptional),
					},
				];
			}),
		),
		amounts,
		glasses: countServings(picks, 'glass'),
		methods: countServings(picks, 'method'),
		// Upstream leaves some blank.
		garnishes: picks.filter((pick) => Boolean(pick.cocktail.garnish)),
		batches: listBatches(
			picks,
			new Map(ingredients.map((ingredient) => [ingredient.id, ingredient])),
		),
	};
}
