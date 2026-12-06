/** Strips what a typed search should not have to match: case, accents and apostrophes. */
export function foldText(text: string): string {
	return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’]/g, '');
}
