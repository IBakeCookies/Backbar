import type { Cocktail, TranslatableName } from '#lib/business/type/catalogue.ts';
import { formatAbv } from '#lib/presentation/utils/amount.ts';
import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';

/** "Coupe · 18%", and with the method "Coupe · 18% · Shake"; a part the cocktail lacks is left out. */
export function formatCocktailMeta(
	{ glass, abv, method }: Pick<Cocktail, 'glass' | 'abv' | 'method'>,
	withMethod = false,
): string {
	return [
		glass && localizeName(glass),
		abv !== null && formatAbv(abv),
		withMethod && method && localizeName(method),
	]
		.filter(Boolean)
		.join(' · ');
}

/** "Tequila Blanco · Triple Sec · Lime juice", in the active locale. */
export function formatIngredientNames(
	ingredientIds: readonly string[],
	getName: (ingredientId: string) => TranslatableName,
): string {
	return ingredientIds.map((ingredientId) => localizeName(getName(ingredientId))).join(' · ');
}
