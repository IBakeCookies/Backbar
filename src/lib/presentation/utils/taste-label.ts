import type { Taste } from '#lib/business/model/cocktail-taste.ts';
import * as m from '#lib/paraglide/messages.js';

// Total, so a new taste fails to compile until it has a label; key order is the controls' order.
export const TASTE_LABEL: Record<Taste, () => string> = {
	sour: m.cocktails_taste_sour,
	sweet: m.cocktails_taste_sweet,
	bitter: m.cocktails_taste_bitter,
	dry: m.cocktails_taste_dry,
	fruity: m.cocktails_taste_fruity,
	herbal: m.cocktails_taste_herbal,
	spicy: m.cocktails_taste_spicy,
};
