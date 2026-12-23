import type { Cocktail } from '#lib/data/type/catalogue.ts';
import type { MatchingCatalogue } from '#lib/business/model/matching.ts';
import { compareCocktailsByName } from '#lib/business/model/cocktail-filter.ts';
import { matchCocktails } from '#lib/business/model/matching.ts';

type UnlockCatalogue = {
	ingredients: MatchingCatalogue['ingredients'];
	cocktails: readonly (MatchingCatalogue['cocktails'][number] & Pick<Cocktail, 'name'>)[];
};

const ROW_CAP = 6;

/** What adding each bottle alone to the shelf does: the cocktails it makes ready, by name, and how many others it brings closer. */
export function listUnlocks(
	catalogue: UnlockCatalogue,
	shelf: ReadonlySet<string>,
	ingredientIds: readonly string[],
) {
	// Matched in name order, so each bottle's ready cocktails come out by name.
	const nameOrdered = {
		ingredients: catalogue.ingredients,
		cocktails: catalogue.cocktails.toSorted(compareCocktailsByName),
	};

	const missingCountById = new Map(
		matchCocktails(nameOrdered, shelf).map((match) => [match.cocktailId, match.missing.length]),
	);

	return ingredientIds.map((id) => {
		const closer = matchCocktails(nameOrdered, new Set([...shelf, id])).filter(
			(match) => match.missing.length < missingCountById.get(match.cocktailId)!,
		);

		return {
			id,
			readyIds: closer
				.filter((match) => match.missing.length === 0)
				.map((match) => match.cocktailId),
			closerCount: closer.filter((match) => match.missing.length > 0).length,
		};
	});
}

/**
 * The bottles one purchase away from more ready cocktails, best first: by the ready cocktails not
 * disliked, then the disliked ones. A row holds every bottle that makes the same cocktails ready,
 * the one bringing most others one step closer first.
 */
export function rankUnlocks(
	catalogue: UnlockCatalogue,
	shelf: ReadonlySet<string>,
	dislikedIds: ReadonlySet<string> = new Set(),
) {
	const unownedIds = catalogue.ingredients.map(({ id }) => id).filter((id) => !shelf.has(id));

	const bottles = listUnlocks(catalogue, shelf, unownedIds)
		.filter((bottle) => bottle.readyIds.length > 0)
		.map(({ id, readyIds, closerCount }) => ({
			id,
			allReadyIds: readyIds,
			readyIds: readyIds.filter((cocktailId) => !dislikedIds.has(cocktailId)),
			dislikedReadyIds: readyIds.filter((cocktailId) => dislikedIds.has(cocktailId)),
			closerCount,
		}))
		.toSorted(
			(first, second) =>
				second.readyIds.length - first.readyIds.length ||
				second.dislikedReadyIds.length - first.dislikedReadyIds.length ||
				second.closerCount - first.closerCount ||
				(first.id < second.id ? -1 : 1),
		);

	// Sorted first, so each row leads with its best bottle and the rows come out best first.
	const rows = Map.groupBy(bottles, (bottle) => bottle.allReadyIds.join(' '));

	return [...rows.values()].slice(0, ROW_CAP).map(([top, ...rest]) => ({
		ingredientIds: [top.id, ...rest.map((bottle) => bottle.id)],
		allReadyIds: top.allReadyIds,
		readyIds: top.readyIds,
		dislikedReadyIds: top.dislikedReadyIds,
		closerCount: top.closerCount,
	}));
}
