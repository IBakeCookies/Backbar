/* A recipe amount as a user reads it: times the servings, its unit singular or
   plural, a range by its upper end, numbers and units in the page's language. */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatAmount } from '#lib/presentation/utils/amount.ts';

const mock = vi.hoisted(() => ({
	url: new URL('http://localhost/'),
}));

vi.mock('$app/state', () => ({
	page: {
		get url() {
			return mock.url;
		},
	},
}));

const ML = {
	unit: {
		en: 'ml',
	},
};

const DASH = {
	unit: {
		en: 'dash',
		de: 'Spritzer',
	},
	unitPlural: {
		en: 'dashes',
		de: 'Spritzer',
	},
};

const LEAF = {
	unit: {
		en: 'leaf',
		de: 'Blatt',
	},
	unitPlural: {
		en: 'leaves',
		de: 'Blätter',
	},
};

function format(
	line: Partial<Parameters<typeof formatAmount>[0]> &
		Pick<Parameters<typeof formatAmount>[0], 'unit'>,
	servings = 1,
) {
	return formatAmount(
		{
			amount: 1,
			amountMax: null,
			...line,
		},
		servings,
	);
}

describe('formatAmount', () => {
	beforeEach(() => {
		mock.url = new URL('http://localhost/');
	});

	it('writes the number and its unit', () => {
		expect(
			format({
				...ML,
				amount: 22.5,
			}),
		).toBe('22.5 ml');
	});

	it('multiplies by the servings', () => {
		expect(
			format(
				{
					...ML,
					amount: 22.5,
				},
				4,
			),
		).toBe('90 ml');
	});

	it('reads one in the singular, and more in the plural', () => {
		expect(format(DASH)).toBe('1 dash');
		expect(format(DASH, 2)).toBe('2 dashes');
	});

	it('writes a range, its unit by the upper end', () => {
		expect(
			format({
				...DASH,
				amountMax: 2,
			}),
		).toBe('1–2 dashes');
	});

	it('multiplies both ends of a range', () => {
		expect(
			format(
				{
					...ML,
					amount: 120,
					amountMax: 150,
				},
				2,
			),
		).toBe('240–300 ml');
	});

	it('writes a top-up without a number, however many servings', () => {
		expect(
			format(
				{
					unit: {
						en: 'top-up',
					},
				},
				3,
			),
		).toBe('Top up');
	});

	it('speaks German under /de', () => {
		mock.url = new URL('http://localhost/de/party');

		expect(
			format({
				...LEAF,
				amount: 2.5,
			}),
		).toBe('2,5 Blätter');

		expect(format(LEAF)).toBe('1 Blatt');
	});
});
