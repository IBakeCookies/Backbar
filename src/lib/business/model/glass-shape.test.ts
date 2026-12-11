/* Which drawing stands in for a cocktail's photo: 11 glass shapes cover every
   glass in the catalogue, so a related glass borrows the nearest shape. */

import { describe, expect, it } from 'vitest';
import addition from '#lib/data/catalogue/addition.json';
import upstream from '#lib/data/catalogue/catalogue.json';
import { getGlassShape } from '#lib/business/model/glass-shape.ts';

describe('getGlassShape', () => {
	it.each([
		['Lowball', 'lowball', 'Tumbler'],
		['Julep', 'lowball', 'Julep-Becher'],
		['Highball', 'highball', 'Highballglas'],
		['Fizzio', 'highball', 'Fizzio-Glas'],
		['Coupe', 'coupe', 'Coupette'],
		['Margarita', 'coupe', 'Margaritaglas'],
		['Cocktail', 'cocktail', 'Cocktailglas'],
		['Nick and Nora', 'nick-and-nora', 'Nick-and-Nora-Glas'],
		['Wine', 'wine', 'Weinglas'],
		['Absinthe', 'wine', 'Absinthglas'],
		['Hurricane', 'hurricane', 'Hurricane-Glas'],
		['Glass mug', 'mug', 'Henkelglas'],
		['Copper mug', 'mug', 'Kupferbecher'],
		['Tiki', 'tiki', 'Tiki-Becher'],
		['Champagne', 'flute', 'Sektflöte'],
		['Shot', 'shot', 'Schnapsglas'],
	])('draws a %s glass as the %s shape', (en, shape, de) => {
		expect(
			getGlassShape({
				en,
				de,
			}),
		).toBe(shape);
	});

	it('a cocktail with no glass has no shape', () => {
		expect(getGlassShape(null)).toBeNull();
	});

	// The weekly data update fails here, naming the glass, until it is drawn.
	it('every glass in the catalogue has a shape', () => {
		const glasses = [...upstream.cocktails, ...addition.cocktails].flatMap(
			(cocktail) => cocktail.glass ?? [],
		);

		expect(
			glasses.filter((glass) => getGlassShape(glass) === null).map((glass) => glass.en),
		).toEqual([]);
	});
});
