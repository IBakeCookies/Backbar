import type { Catalogue } from '#lib/data/type/catalogue.ts';
import addition from '#lib/data/catalogue/addition.json';
import { addUnitPlurals } from '#lib/data/utils/unit-plural.ts';
import { renameUnits } from '#lib/data/utils/unit-rename.ts';

/** A dynamic import, so the 1.6 MB catalogue is a cached chunk rather than serialized into every navigation. */
export async function $readCatalogue(): Promise<Catalogue> {
	const upstream = (await import('#lib/data/catalogue/catalogue.json')).default;

	return {
		commit: upstream.commit,
		cocktails: [...upstream.cocktails, ...addition.cocktails].map((cocktail) =>
			addUnitPlurals(renameUnits(cocktail)),
		),
		ingredients: [...upstream.ingredients, ...addition.ingredients],
	};
}
