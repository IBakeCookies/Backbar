import type { RecipeLine } from '#lib/business/type/catalogue.ts';
import * as m from '#lib/paraglide/messages.js';
import { ML_UNIT, TOP_UP_UNIT } from '#lib/business/utils/unit.ts';
import { activeLocale, localizeName } from '#lib/presentation/utils/locale.svelte.ts';

/**
 * "22.5 ml", "120–150 ml", "1 barspoon", "10 leaves", times `servings`, so 1 dash for 2 reads
 * "2 dashes"; a top-up reads "Top up", with no number.
 */
export function formatAmount(
	{
		amount,
		amountMax,
		unit,
		unitPlural,
	}: Pick<RecipeLine, 'amount' | 'amountMax' | 'unit' | 'unitPlural'>,
	servings: number,
): string {
	if (unit.en === TOP_UP_UNIT) return m.cocktail_top_up();

	const low = amount * servings;
	const high = amountMax === null ? null : amountMax * servings;
	const numberFormat = new Intl.NumberFormat(activeLocale.value);
	const number = high === null ? numberFormat.format(low) : numberFormat.formatRange(low, high);
	// A range reads by its upper end: "1–2 dashes".
	const isOne = new Intl.PluralRules(activeLocale.value).select(high ?? low) === 'one';

	return `${number} ${localizeName(isOne ? unit : (unitPlural ?? unit))}`;
}

/** "145 ml", "1,440 ml". */
export function formatMillilitres(amount: number): string {
	return formatAmount(
		{
			amount,
			amountMax: null,
			unit: {
				en: ML_UNIT,
			},
		},
		1,
	);
}

/** A cocktail's strength, to the whole percent. */
export function formatAbv(abv: number): string {
	return m.cocktails_abv({
		abv: Math.round(abv),
	});
}

/** A share from 0 to 1 as a percent, to `fractionDigits` decimals at most: "1.9%", "1,9 %". */
export function formatPercent(share: number, fractionDigits = 1): string {
	return new Intl.NumberFormat(activeLocale.value, {
		style: 'percent',
		maximumFractionDigits: fractionDigits,
	}).format(share);
}
