/** What the method waters a drink down by, as upstream reckons it. */
export const DILUTION_BY_METHOD: ReadonlyMap<string, number> = new Map([
	['Shake', 1.25],
	['Blend', 1.25],
	['Stir', 1.2],
	['Build', 1.1],
	['Muddle', 1.1],
	['Layer', 1],
]);
