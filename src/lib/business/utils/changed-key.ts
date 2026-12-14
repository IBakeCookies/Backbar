/** How many keys either map holds that the other lacks or holds another value under. */
export function countChangedKeys<Key, Value>(
	first: ReadonlyMap<Key, Value>,
	second: ReadonlyMap<Key, Value>,
): number {
	return [...new Set([...first.keys(), ...second.keys()])].filter(
		(key) => first.get(key) !== second.get(key),
	).length;
}
