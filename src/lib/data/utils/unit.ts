/** Upstream's unit for a volume: only lines in it are measured. */
export const ML_UNIT = 'ml';

/** Upstream's unit for filling the glass to the brim: its amount measures nothing. */
export const TOP_UP_UNIT = 'top-up';

/** What one of a unit holds in ml, as upstream's own strengths come out; only the units a batch counts. */
export const ML_BY_UNIT: ReadonlyMap<string, number> = new Map([
	[ML_UNIT, 1],
	['teaspoon', 5],
	['barspoon', 5],
	['dash', 0.3],
	['drop', 0.05],
]);
