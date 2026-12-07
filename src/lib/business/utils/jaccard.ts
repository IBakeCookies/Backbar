/** The share of the two sets' members that both hold (Jaccard), from 0 to 1; at least one set has members. */
export function getJaccardIndex<T>(first: ReadonlySet<T>, second: ReadonlySet<T>): number {
	return first.intersection(second).size / first.union(second).size;
}
