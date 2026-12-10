import type { Ingredient, RecipeLine } from '#lib/data/type/catalogue.ts';
import { traceAncestors } from '#lib/business/utils/reach.ts';
import { sumNumbers } from '#lib/business/utils/sum.ts';
import { ML_UNIT, TOP_UP_UNIT } from '#lib/business/utils/unit.ts';

/** The tastes read from upstream's words; Sweet and Dry come from sugar instead. */
const WORDS = ['sour', 'bitter', 'fruity', 'herbal', 'spicy'] as const;
const TASTES = [...WORDS, 'sweet', 'dry'] as const;

export type Taste = (typeof TASTES)[number];

/** Of the drink's volume, what the ingredients carrying a word must make up. */
const MIN_WORD_SHARE = 0.2;
// g/L of the drink.
const MIN_SWEET_SUGAR = 150;
const MAX_DRY_SUGAR = 50;
// g/L of the ingredient: a sweeter line not in ml leaves the drink's sugar unmeasurable.
const MAX_UNMEASURED_SUGAR = 50;

type TasteLine = Pick<RecipeLine, 'ingredientId' | 'amount' | 'unit' | 'isOptional'>;

type TasteIngredient = Pick<Ingredient, 'parentId' | 'sugarGramsPerLitre' | 'tasteDescriptors'>;

/** Whether an upstream tag names a taste, which `getTastes` reads from the recipe instead. */
export function isTasteTag(tag: string): boolean {
	return (TASTES as readonly string[]).includes(tag.toLowerCase());
}

/** A drink's tastes from its required lines, where only ml lines are measured (a range by its `amount`). */
export function getTastes(
	lines: readonly TasteLine[],
	ingredientById: ReadonlyMap<string, TasteIngredient>,
): Taste[] {
	// Catalogue lines name catalogue ingredients.
	const getIngredient = (line: TasteLine) => ingredientById.get(line.ingredientId)!;
	const requiredLines = lines.filter((line) => !line.isOptional);
	const measuredLines = requiredLines.filter((line) => line.unit.en === ML_UNIT);
	const unmeasuredLines = requiredLines.filter((line) => line.unit.en !== ML_UNIT);
	const volume = sumNumbers(measuredLines.map((line) => line.amount));

	// A spirit counts toward the volume but carries no words: upstream tags spirits unevenly.
	const wordLines = measuredLines.filter(
		(line) => !traceAncestors([line.ingredientId], ingredientById).has('spirits'),
	);

	const tastes: Taste[] = WORDS.filter((word) => {
		const carryingLines = wordLines.filter((line) =>
			getIngredient(line).tasteDescriptors.includes(word),
		);

		return sumNumbers(carryingLines.map((line) => line.amount)) / volume >= MIN_WORD_SHARE;
	});

	const isSugarMeasured =
		measuredLines.every((line) => getIngredient(line).sugarGramsPerLitre !== null) &&
		unmeasuredLines.every((line) => {
			const sugar = getIngredient(line).sugarGramsPerLitre;

			return sugar === null || sugar <= MAX_UNMEASURED_SUGAR;
		});

	if (!isSugarMeasured) return tastes;

	const sugar =
		sumNumbers(
			// Every measured line's sugar is known, checked above.
			measuredLines.map((line) => line.amount * getIngredient(line).sugarGramsPerLitre!),
		) / volume;

	// A top-up waters the sugar down by an unknown amount, so it can only take a drink off Sweet.
	const hasTopUp = unmeasuredLines.some((line) => line.unit.en === TOP_UP_UNIT);

	if (sugar >= MIN_SWEET_SUGAR && !hasTopUp) tastes.push('sweet');

	if (sugar <= MAX_DRY_SUGAR) tastes.push('dry');

	return tastes;
}
