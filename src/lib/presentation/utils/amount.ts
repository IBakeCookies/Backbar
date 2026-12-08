import type { RecipeLine } from '#lib/business/type/catalogue.ts';
import * as m from '#lib/paraglide/messages.js';
import { activeLocale, localizeName } from '#lib/presentation/utils/locale.svelte.ts';

// Upstream's unit for filling the glass to the brim: its amount measures nothing.
const TOP_UP_UNIT = 'top-up';

/** "22.5 ml", "120–150 ml", "1 barspoon", "10 leaves"; a top-up reads "Top up", with no number. */
export function formatAmount({ amount, amountMax, unit, unitPlural }: RecipeLine): string {
	if (unit.en === TOP_UP_UNIT) return m.cocktail_top_up();

	const numberFormat = new Intl.NumberFormat(activeLocale.value);

	const number =
		amountMax === null ? numberFormat.format(amount) : numberFormat.formatRange(amount, amountMax);

	// A range reads by its upper end: "1–2 dashes".
	const isOne = new Intl.PluralRules(activeLocale.value).select(amountMax ?? amount) === 'one';

	return `${number} ${localizeName(isOne ? unit : (unitPlural ?? unit))}`;
}

/** A cocktail's strength, to the whole percent. */
export function formatAbv(abv: number): string {
	return m.cocktails_abv({
		abv: Math.round(abv),
	});
}

/** A share from 0 to 1 as a percent, to one decimal at most: "1.9%", "1,9 %". */
export function formatPercent(share: number): string {
	return new Intl.NumberFormat(activeLocale.value, {
		style: 'percent',
		maximumFractionDigits: 1,
	}).format(share);
}
