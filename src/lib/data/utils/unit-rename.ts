import type { Cocktail } from '#lib/data/type/catalogue.ts';
import { unit as germanUnit } from '#lib/data/catalogue/de.json';
import unitRename from '#lib/data/catalogue/unit-rename.json';

// Upstream words that are not a unit, read as one of ours; merged on read like unit-plural.json, never by the import (data/AGENTS.md, settled).
const UNIT_BY_WORD = new Map(Object.entries(unitRename));
const GERMAN_BY_UNIT = new Map(Object.entries(germanUnit));

export function renameUnits(cocktail: Cocktail): Cocktail {
	return {
		...cocktail,
		lines: cocktail.lines.map((line) => {
			const unit = UNIT_BY_WORD.get(line.unit.en);

			return unit === undefined
				? line
				: {
						...line,
						unit: {
							en: unit,
							de: GERMAN_BY_UNIT.get(unit),
						},
					};
		}),
	};
}
