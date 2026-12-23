import { resolveShelf } from '#lib/business/model/shelf.ts';

// Repeated, one bottle each.
const SHELF_KEY = 'shelf';

function readSharedIds(hash: string) {
	return new URLSearchParams(hash.slice(1)).getAll(SHELF_KEY);
}

export function hasSharedShelf(hash: string): boolean {
	return readSharedIds(hash).length > 0;
}

/** The bottles a shared bar's link carries in its hash, which anyone can edit: each once, kept to what a shelf holds; undefined when the hash names no shelf, so the page is no visit. */
export function readSharedShelf(
	hash: string,
	ingredientIds: ReadonlySet<string>,
): string[] | undefined {
	if (!hasSharedShelf(hash)) return undefined;

	return resolveShelf([...new Set(readSharedIds(hash))], ingredientIds);
}

/** The hash of a shared bar's link, `#` included; '' for an empty shelf, so its link is the plain Home. */
export function writeSharedShelf(shelf: Iterable<string>): string {
	const hash = new URLSearchParams([...shelf].map((id) => [SHELF_KEY, id])).toString();

	return hash === '' ? '' : `#${hash}`;
}
