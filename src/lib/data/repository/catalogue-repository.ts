import type { Catalogue, Cocktail } from '#lib/data/type/catalogue.ts';
import addition from '#lib/data/catalogue/addition.json';
import unitPlural from '#lib/data/catalogue/unit-plural.json';

// Merged on read like addition.json, never by the import (data/AGENTS.md, settled).
const PLURAL_BY_UNIT = new Map(Object.entries(unitPlural));

function addUnitPlurals(cocktail: Cocktail): Cocktail {
	return {
		...cocktail,
		lines: cocktail.lines.map((line) => ({
			...line,
			unitPlural: PLURAL_BY_UNIT.get(line.unit.en),
		})),
	};
}

/** A dynamic import, so the 1.6 MB catalogue is a cached chunk rather than serialized into every navigation. */
export async function $readCatalogue(): Promise<Catalogue> {
	const upstream = (await import('#lib/data/catalogue/catalogue.json')).default;

	return {
		commit: upstream.commit,
		cocktails: [...upstream.cocktails, ...addition.cocktails].map(addUnitPlurals),
		ingredients: [...upstream.ingredients, ...addition.ingredients],
	};
}
