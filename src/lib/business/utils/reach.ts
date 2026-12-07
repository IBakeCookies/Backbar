/** Maps every node reachable from the seeds to the seed it was first reached from; a seed maps to itself. */
export function traceReach<T>(seeds: Iterable<T>, findNext: (node: T) => Iterable<T>): Map<T, T> {
	const seedByNode = new Map(Array.from(seeds, (seed) => [seed, seed] as const));

	// A Map's iterator visits entries added during the loop, so this runs breadth-first to a fixpoint.
	for (const [node, seed] of seedByNode) {
		for (const next of findNext(node)) {
			if (!seedByNode.has(next)) seedByNode.set(next, seed);
		}
	}

	return seedByNode;
}

/** The ids and every ancestor of theirs, walking `parentId`. */
export function traceAncestors(
	ids: Iterable<string>,
	nodeById: ReadonlyMap<string, { parentId: string | null }>,
) {
	return traceReach(ids, (id) =>
		[nodeById.get(id)?.parentId].filter((parentId) => parentId != null),
	);
}
