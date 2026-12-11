/* Which colour a glass drawing's liquid takes: the colour of the drink's
   strongest coloured ingredient, or none, which keeps the theme's tint. */

import { describe, expect, it } from 'vitest';
import addition from '#lib/data/catalogue/addition.json';
import upstream from '#lib/data/catalogue/catalogue.json';
import { getLiquidColor } from '#lib/business/model/liquid-color.ts';

function createLine(ingredientId: string, isOptional = false) {
	return {
		ingredientId,
		isOptional,
	};
}

const COLORED_INGREDIENTS = [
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
] as const;

describe('getLiquidColor', () => {
	it.each(COLORED_INGREDIENTS)('colours a drink with %s %s', (ingredientId, color) => {
		expect(getLiquidColor([createLine('gin'), createLine(ingredientId)])).toBe(color);
	});

	// The weaker colour comes first, so a pass is the order and not the line position.
	it.each([
		['blue-curacao', 'coffee-liqueur', 'brown'],
		['creme-de-menthe', 'blue-curacao', 'blue'],
		['creme-de-violette', 'green-chartreuse', 'green'],
		['grenadine-syrup', 'creme-de-cassis', 'purple'],
		['orange-juice', 'grenadine-syrup', 'red'],
		['pineapple-juice', 'orange-juice', 'orange'],
		['cream-of-coconut', 'pineapple-juice', 'yellow'],
	])('a drink with %s and %s is %s', (weaker, stronger, color) => {
		expect(getLiquidColor([createLine(weaker), createLine(stronger)])).toBe(color);
	});

	it('a drink with no coloured ingredient has no colour', () => {
		expect(
			getLiquidColor([createLine('gin'), createLine('lime-juice'), createLine('simple-syrup')]),
		).toBeNull();
	});

	it('an optional coloured line does not colour the drink', () => {
		expect(getLiquidColor([createLine('gin'), createLine('grenadine-syrup', true)])).toBeNull();
	});

	// The weekly data update fails here, naming the id, when upstream renames one.
	it('every coloured ingredient is in the catalogue', () => {
		const ids = new Set(
			[...upstream.ingredients, ...addition.ingredients].map((ingredient) => ingredient.id),
		);

		expect(
			COLORED_INGREDIENTS.map(([ingredientId]) => ingredientId).filter((id) => !ids.has(id)),
		).toEqual([]);
	});
});
