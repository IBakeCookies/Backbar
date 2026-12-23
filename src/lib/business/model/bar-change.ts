import type { Bar } from '#lib/data/type/bar.ts';
import type { MadeEntry } from '#lib/data/type/made-entry.ts';
import type { OwnCocktail } from '#lib/data/type/own-cocktail.ts';
import { countChangedKeys } from '#lib/business/utils/changed-key.ts';

/** Each own cocktail's content by its id: as JSON, so a copy equals what it was copied from. */
function mapContentById(ownCocktails: readonly OwnCocktail[]) {
	return new Map(ownCocktails.map((cocktail) => [cocktail.id, JSON.stringify(cocktail)]));
}

function listIds(madeLog: readonly MadeEntry[]) {
	return new Set(madeLog.map((entry) => entry.id));
}

/** How many bottles, ratings, own cocktails, notes, party picks, made entries and running-low marks differ from the exported bar's: each once, however often it changed. */
export function countBarChanges(exported: Bar, current: Bar): number {
	return (
		new Set(exported.shelf).symmetricDifference(new Set(current.shelf)).size +
		countChangedKeys(exported.ratings, current.ratings) +
		countChangedKeys(mapContentById(exported.ownCocktails), mapContentById(current.ownCocktails)) +
		countChangedKeys(exported.notes, current.notes) +
		countChangedKeys(exported.party, current.party) +
		listIds(exported.madeLog).symmetricDifference(listIds(current.madeLog)).size +
		new Set(exported.runningLow).symmetricDifference(new Set(current.runningLow)).size
	);
}
