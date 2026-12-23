import type { Ingredient, RecipeLine, TranslatableName } from '#lib/data/type/catalogue.ts';
import { ML_BY_UNIT, TOP_UP_UNIT } from '#lib/data/utils/unit.ts';

export type StrengthRecipe = {
	method: TranslatableName | null;
	lines: readonly Pick<RecipeLine, 'ingredientId' | 'amount' | 'unit'>[];
};

/** What the method waters a drink down by, as upstream reckons it. */
export const DILUTION_BY_METHOD: ReadonlyMap<string, number> = new Map([
	['Shake', 1.25],
	['Blend', 1.25],
	['Stir', 1.2],
	['Build', 1.1],
	['Muddle', 1.1],
	['Layer', 1],
]);

/** The units upstream reckons with; three are not in `ML_BY_UNIT`, since a batch cannot measure by them. */
const RECKONED_ML_BY_UNIT = new Map([
	...ML_BY_UNIT,
	['part', 30],
	['tablespoon', 5],
	[TOP_UP_UNIT, 60],
]);

/** A drink's strength as upstream reckons it: the alcohol in its lines over their volume, watered down by the method. */
export function reckonAbv(
	{ method, lines }: StrengthRecipe,
	ingredientById: ReadonlyMap<string, Pick<Ingredient, 'strength'>>,
): number {
	const pours = lines.map(({ ingredientId, amount, unit }) => ({
		volume: amount * (RECKONED_ML_BY_UNIT.get(unit.en) ?? 0),
		strength: ingredientById.get(ingredientId)!.strength,
	}));

	const alcohol = pours.reduce((total, { volume, strength }) => total + volume * strength, 0);
	const volume = pours.reduce((total, pour) => total + pour.volume, 0);

	return alcohol / (volume * ((method && DILUTION_BY_METHOD.get(method.en)) ?? 1));
}
