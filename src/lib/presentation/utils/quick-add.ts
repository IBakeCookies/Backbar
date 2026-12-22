import type { ShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
import * as m from '#lib/paraglide/messages.js';
import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';
import { showUndoToast } from '#lib/presentation/utils/toast.ts';

/** Puts an ingredient on the shelf and raises a toast whose Undo takes it off again. */
export function addIngredientToShelf(shelfStore: ShelfStore, ingredientId: string) {
	shelfStore.add(ingredientId);

	showUndoToast(
		m.cocktails_added({
			name: localizeName(shelfStore.getName(ingredientId)),
		}),
		m.common_undo(),
		// Never a toggle: the toast outlives the page, and the bottle may be unticked by then.
		() => shelfStore.remove(ingredientId),
	);
}

/** Puts the starter bar on the shelf and raises one toast whose Undo takes those bottles off again. */
export function addStarterBarToShelf(shelfStore: ShelfStore) {
	const { starterBottleIds } = shelfStore;

	for (const ingredientId of starterBottleIds) shelfStore.add(ingredientId);

	showUndoToast(
		m.cocktails_starter_added({
			bottles: m.shelf_bottles({
				count: starterBottleIds.length,
			}),
		}),
		m.common_undo(),
		// Never clears the shelf: a bottle added since stays.
		() => {
			for (const ingredientId of starterBottleIds) shelfStore.remove(ingredientId);
		},
	);
}

/** Takes an ingredient off the shelf and raises a toast whose Undo puts it back. */
export function removeIngredientFromShelf(shelfStore: ShelfStore, ingredientId: string) {
	shelfStore.remove(ingredientId);

	showUndoToast(
		m.home_removed({
			name: localizeName(shelfStore.getName(ingredientId)),
		}),
		m.common_undo(),
		// Never a toggle, as above.
		() => shelfStore.add(ingredientId),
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
