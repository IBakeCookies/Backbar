import type { Strength } from '#lib/business/model/cocktail-filter.ts';
import * as m from '#lib/paraglide/messages.js';

// Total, so a new strength fails to compile until it has a label; key order is the controls' order.
export const STRENGTH_LABEL: Record<Strength, () => string> = {
	'non-alcoholic': m.cocktails_strength_non_alcoholic,
	weak: m.cocktails_strength_weak,
	medium: m.cocktails_strength_medium,
	strong: m.cocktails_strength_strong,
};
