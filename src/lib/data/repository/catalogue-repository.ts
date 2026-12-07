import type { Catalogue } from '#lib/data/type/catalogue.ts';

/** A dynamic import, so the 1.6 MB catalogue is a cached chunk rather than serialized into every navigation. */
export async function $readCatalogue(): Promise<Catalogue> {
	return (await import('#lib/data/catalogue/catalogue.json')).default;
}
