import type { ShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
import * as m from '#lib/paraglide/messages.js';
import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';

/** A shelf group's heading: its kind's name, or Other for the loose ingredients. */
export function getShelfGroupName(shelfStore: ShelfStore, groupId: string | null): string {
	return groupId === null ? m.shelf_other() : localizeName(shelfStore.getName(groupId));
}
