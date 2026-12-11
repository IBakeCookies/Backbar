import type { Catalogue } from '#lib/data/type/catalogue.ts';
import addition from '#lib/data/catalogue/addition.json';
import { addUnitPlurals } from '#lib/data/utils/unit-plural.ts';
import { renameUnits } from '#lib/data/utils/unit-rename.ts';

/**
 * A dynamic import, so the 1.6 MB catalogue is a cached chunk rather than serialized into every navigation.
 * `withPhotos: false` is every build not asked for photos (docs/deployment.md, the Vercel section).
 */
export async function $readCatalogue({ withPhotos }: { withPhotos: boolean }): Promise<Catalogue> {
	const upstream = (await import('#lib/data/catalogue/catalogue.json')).default;

	return {
		commit: upstream.commit,
		cocktails: [...upstream.cocktails, ...addition.cocktails].map((cocktail) => ({
			...addUnitPlurals(renameUnits(cocktail)),
			photo: withPhotos ? cocktail.photo : null,
		})),
		ingredients: [...upstream.ingredients, ...addition.ingredients],
	};
}
