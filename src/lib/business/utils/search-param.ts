/** Every value the address gives the key that passes `isValid`, each once, in address order. */
export function readUniqueParams<T extends string>(
	searchParams: Pick<URLSearchParams, 'getAll'>,
	key: string,
	isValid: (value: string) => value is T,
): T[] {
	return [...new Set(searchParams.getAll(key))].filter(isValid);
}
