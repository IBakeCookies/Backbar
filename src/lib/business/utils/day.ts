/** The local calendar day as YYYY-MM-DD; `toISOString` would give the UTC day. */
export function formatLocalDay(time: number): string {
	const date = new Date(time);

	return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
		.map((part) => String(part).padStart(2, '0'))
		.join('-');
}
