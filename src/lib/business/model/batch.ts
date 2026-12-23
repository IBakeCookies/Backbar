import type { Cocktail, Ingredient, RecipeLine } from '#lib/data/type/catalogue.ts';
import { traceAncestors } from '#lib/business/utils/reach.ts';
import { sumNumbers } from '#lib/business/utils/sum.ts';
import { ML_BY_UNIT, ML_UNIT } from '#lib/business/utils/unit.ts';
import { DILUTION_BY_METHOD } from '#lib/business/model/dilution.ts';
import { ASSUMED_INGREDIENT_ID } from '#lib/business/model/matching.ts';
import { estimateAbv } from '#lib/business/model/own-cocktail.ts';

type BatchLine = Pick<
	RecipeLine,
	'ingredientId' | 'amount' | 'amountMax' | 'unit' | 'unitPlural' | 'isOptional'
>;

type BatchPick = {
	cocktail: Pick<Cocktail, 'method'> & { lines: readonly BatchLine[] };
	servings: number;
};

type IngredientById = ReadonlyMap<string, Pick<Ingredient, 'parentId' | 'strength'>>;

// What keeps in a bottle: no juice, bubbles, dairy or coffee.
const BATCHED_FAMILY_IDS: ReadonlySet<string> = new Set([
	'spirits',
	'liqueurs',
	'creme-de',
	'aperitif',
	'fortified-wine',
	'bitters',
	'sweeteners',
	'saline-solution',
]);

/** The weakest batch for the freezer, in percent with the water in: a rule of thumb, no measured source. */
const FREEZER_STRENGTH = 22;

function isBatched({ cocktail, servings }: BatchPick, ingredientById: IngredientById) {
	const method = cocktail.method?.en;

	return (
		servings >= 2 &&
		(method === 'Stir' || method === 'Build') &&
		cocktail.lines.every(
			(line) =>
				ML_BY_UNIT.has(line.unit.en) &&
				!BATCHED_FAMILY_IDS.isDisjointFrom(traceAncestors([line.ingredientId], ingredientById)),
		)
	);
}

function mixBatch(
	{ cocktail: { method, lines }, servings }: BatchPick,
	ingredientById: IngredientById,
) {
	const measuredLines = lines.map(({ ingredientId, amount, unit }) => ({
		ingredientId,
		amount: amount * ML_BY_UNIT.get(unit.en)!,
		unit: {
			en: ML_UNIT,
		},
	}));

	const volume = sumNumbers(measuredLines.map((line) => line.amount)) * servings;
	const total = volume * DILUTION_BY_METHOD.get(method!.en)!;

	const isFreezable =
		estimateAbv(
			{
				method,
				lines: measuredLines,
			},
			ingredientById,
		)! >= FREEZER_STRENGTH;

	const water: BatchLine = {
		ingredientId: ASSUMED_INGREDIENT_ID,
		amount: Math.round(total - volume),
		amountMax: null,
		unit: {
			en: ML_UNIT,
		},
		isOptional: false,
	};

	return {
		lines: [
			...lines.map((line) => ({
				...line,
				amount: line.amount * servings,
				amountMax: line.amountMax === null ? null : line.amountMax * servings,
			})),
			water,
		],
		total: Math.round(total),
		pour: Math.round(total / servings),
		isFreezable,
		// A built drink's water leaves room for the ice to melt.
		isOverIce: method!.en === 'Build' || !isFreezable,
	};
}

/** The picks that can be bottled before the party, in their order, each beside its batch: Water last, volumes in ml. */
export function listBatches<PartyPick extends BatchPick>(
	picks: readonly PartyPick[],
	ingredientById: IngredientById,
) {
	return picks
		.filter((pick) => isBatched(pick, ingredientById))
		.map((pick) => ({
			...pick,
			...mixBatch(pick, ingredientById),
		}));
}
