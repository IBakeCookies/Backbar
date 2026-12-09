import type { Cocktail } from '#lib/data/type/catalogue.ts';
import unitPlural from '#lib/data/catalogue/unit-plural.json';

// Merged on read like addition.json, never by the import (data/AGENTS.md, settled).
const PLURAL_BY_UNIT = new Map(Object.entries(unitPlural));

export function addUnitPlurals(cocktail: Cocktail): Cocktail {
	return {
		...cocktail,
		lines: cocktail.lines.map((line) => ({
			...line,
			unitPlural: PLURAL_BY_UNIT.get(line.unit.en),
		})),
	};
}
