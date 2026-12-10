/** The local calendar day as YYYY-MM-DD; `toISOString` would give the UTC day. */
export function formatLocalDay(time: number): string {
	const date = new Date(time);

	return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
		.map((part) => String(part).padStart(2, '0'))
		.join('-');
}

/** The local calendar days from `from` to `to`: 23:00 to 01:00 the next day is one. */
export function countLocalDays(from: number, to: number): number {
	return (toUtcDay(to) - toUtcDay(from)) / 86_400_000;
}

// Read in UTC, so a 23- or 25-hour day across a DST change still counts as one.
function toUtcDay(time: number) {
	const date = new Date(time);

	return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}
