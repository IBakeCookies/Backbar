import type { ShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
import * as m from '#lib/paraglide/messages.js';
import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';
import { showUndoToast } from '#lib/presentation/utils/toast.ts';

/** Makes the change and raises a toast whose Undo puts these bottles' ticks and running-low marks back as they were. */
function changeShelfWithUndo(
	shelfStore: ShelfStore,
	ingredientIds: readonly string[],
	change: (ingredientId: string) => void,
	message: string,
) {
	const bottles = ingredientIds.map((ingredientId) => ({
		ingredientId,
		isOnShelf: shelfStore.has(ingredientId),
		isRunningLow: shelfStore.isRunningLow(ingredientId),
	}));

	ingredientIds.forEach(change);

	// Never a toggle: the toast outlives the page, and the bottle may have changed by then.
	showUndoToast(message, m.common_undo(), () => {
		for (const { ingredientId, isOnShelf, isRunningLow } of bottles) {
			shelfStore.setBottle(ingredientId, isOnShelf, isRunningLow);
		}
	});
}

/** Puts an ingredient on the shelf and raises a toast whose Undo takes it off again. */
export function addIngredientToShelf(shelfStore: ShelfStore, ingredientId: string) {
	changeShelfWithUndo(
		shelfStore,
		[ingredientId],
		(id) => shelfStore.add(id),
		m.cocktails_added({
			name: localizeName(shelfStore.getName(ingredientId)),
		}),
	);
}

/** Puts the starter bar on the shelf and raises one toast whose Undo takes those bottles off again; a bottle added since stays. */
export function addStarterBarToShelf(shelfStore: ShelfStore) {
	const { starterBottleIds } = shelfStore;

	changeShelfWithUndo(
		shelfStore,
		starterBottleIds,
		(id) => shelfStore.add(id),
		m.cocktails_starter_added({
			bottles: m.shelf_bottles({
				count: starterBottleIds.length,
			}),
		}),
	);
}

/** Takes an ingredient off the shelf and raises a toast whose Undo puts it back. */
export function removeIngredientFromShelf(shelfStore: ShelfStore, ingredientId: string) {
	changeShelfWithUndo(
		shelfStore,
		[ingredientId],
		(id) => shelfStore.remove(id),
		m.home_removed({
			name: localizeName(shelfStore.getName(ingredientId)),
		}),
	);
}

/** Puts a new bottle of an ingredient running low on the shelf, which takes it off the list, and raises a toast with Undo. */
export function markIngredientBought(shelfStore: ShelfStore, ingredientId: string) {
	changeShelfWithUndo(
		shelfStore,
		[ingredientId],
		(id) => shelfStore.add(id),
		m.home_running_low_bought_toast({
			name: localizeName(shelfStore.getName(ingredientId)),
		}),
	);
}

/** Takes an ingredient off the running-low list, its tick left as it is, and raises a toast with Undo. */
export function removeIngredientFromRunningLow(shelfStore: ShelfStore, ingredientId: string) {
	changeShelfWithUndo(
		shelfStore,
		[ingredientId],
		(id) => shelfStore.toggleRunningLow(id),
		m.home_running_low_removed({
			name: localizeName(shelfStore.getName(ingredientId)),
		}),
	);
}

/** Logs the cocktail as made now and raises a toast whose Undo takes back that press only. */
export function markCocktailMade(shelfStore: ShelfStore, cocktailId: string) {
	const entryId = shelfStore.markMade(cocktailId);

	showUndoToast(
		m.cocktail_made_toast({
			name: shelfStore.getCocktail(cocktailId).name,
		}),
		m.common_undo(),
		() => shelfStore.unmarkMade(entryId),
	);
}
