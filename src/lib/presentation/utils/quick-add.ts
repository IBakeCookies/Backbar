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
