import type { TranslatableName } from '#lib/business/type/catalogue.ts';

export type GlassShape =
	| 'lowball'
	| 'highball'
	| 'coupe'
	| 'cocktail'
	| 'nick-and-nora'
	| 'wine'
	| 'hurricane'
	| 'mug'
	| 'tiki'
	| 'flute'
	| 'shot';

/** Every catalogue glass by its English name; a related glass borrows the nearest shape. */
const SHAPE_BY_GLASS = new Map<string, GlassShape>([
	['Lowball', 'lowball'],
	['Julep', 'lowball'],
	['Highball', 'highball'],
	['Fizzio', 'highball'],
	['Coupe', 'coupe'],
	['Margarita', 'coupe'],
	['Cocktail', 'cocktail'],
	['Nick and Nora', 'nick-and-nora'],
	['Wine', 'wine'],
	['Absinthe', 'wine'],
	['Hurricane', 'hurricane'],
	['Glass mug', 'mug'],
	['Copper mug', 'mug'],
	['Tiki', 'tiki'],
	['Coconut shell', 'tiki'],
	['Champagne', 'flute'],
	['Shot', 'shot'],
]);

/** The drawing that stands in for a cocktail's photo; null for no glass, or one not drawn yet. */
export function getGlassShape(glass: TranslatableName | null): GlassShape | null {
	if (glass === null) return null;

	return SHAPE_BY_GLASS.get(glass.en) ?? null;
}
