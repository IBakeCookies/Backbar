type Identified = {
	id: string;
};

export function listIdsMissingFrom(others: Identified[], items: Identified[]): string[] {
	const otherIds = new Set(others.map(({ id }) => id));

	return items.map(({ id }) => id).filter((id) => !otherIds.has(id));
}
