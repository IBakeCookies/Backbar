import type { RecipeLine } from '#lib/business/type/catalogue.ts';
import { listRequiredIngredientIds } from '#lib/business/model/cocktail-filter.ts';

// Strongest first: dark and vivid over pale, so a White Russian is brown and a Piña Colada yellow.
const COLOR_ORDER = [
	'brown',
	'blue',
	'green',
	'purple',
	'red',
	'orange',
	'yellow',
	'cream',
] as const;

export type LiquidColor = (typeof COLOR_ORDER)[number];

// Our own list, by exact id: upstream's ingredient `color` is the bottle's or label's, with `#000` placeholders.
const COLOR_BY_INGREDIENT = new Map<string, LiquidColor>([
	['campari', 'red'],
	['grenadine-syrup', 'red'],
	['cherry-heering', 'red'],
	['cherry-juice', 'red'],
	['cranberry-juice', 'red'],
	['raspberry-syrup', 'red'],
	['strawberry', 'red'],
	['strawberry-jam', 'red'],
	['strawberry-soda', 'red'],
	['strawberry-shrub-syrup', 'red'],
	['tomato-juice', 'red'],
	['blue-curacao', 'blue'],
	['creme-de-menthe', 'green'],
	['midori', 'green'],
	['green-chartreuse', 'green'],
	['creme-de-cassis', 'purple'],
	['creme-de-violette', 'purple'],
	['coffee', 'brown'],
	['espresso', 'brown'],
	['cold-brew-coffee', 'brown'],
	['coffee-liqueur', 'brown'],
	['cola', 'brown'],
	['creme-de-cacao-dark', 'brown'],
	['hot-chocolate', 'brown'],
	['orange-juice', 'orange'],
	['blood-orange-juice', 'orange'],
	['aperol', 'orange'],
	['pineapple-juice', 'yellow'],
	['galliano', 'yellow'],
	['yellow-chartreuse', 'yellow'],
	['cream', 'cream'],
	['milk', 'cream'],
	['baileys-irish-cream', 'cream'],
	['cream-of-coconut', 'cream'],
	['ice-cream', 'cream'],
]);

/** The colour of a glass drawing's liquid; null keeps the theme's tint. */
export function getLiquidColor(
	lines: readonly Pick<RecipeLine, 'ingredientId' | 'isOptional'>[],
): LiquidColor | null {
	const colors = new Set(
		listRequiredIngredientIds(lines).map((ingredientId) => COLOR_BY_INGREDIENT.get(ingredientId)),
	);

	return COLOR_ORDER.find((color) => colors.has(color)) ?? null;
}
