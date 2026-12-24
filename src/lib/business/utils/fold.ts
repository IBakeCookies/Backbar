/**
 * Strips what a typed search should not have to match: case (ß is SS in capitals), accents,
 * apostrophes and full stops. A hyphen reads as a space, and № as No.
 */
export function foldText(text: string): string {
	return text
		.normalize('NFKD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/ß/g, 'ss')
		.replace(/['’.]/g, '')
		.replace(/\p{Pd}/gu, ' ');
}
