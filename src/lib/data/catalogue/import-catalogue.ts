import type {
	Catalogue,
	Cocktail,
	Ingredient,
	RecipeLine,
	TranslatableName,
} from '#lib/data/type/catalogue.ts';
import { reckonAbv } from '#lib/data/utils/abv.ts';
import { removeDuplicatesByKey } from '#lib/data/utils/duplicate.ts';
import { listIdsMissingFrom } from '#lib/data/utils/id.ts';

type UpstreamLine = {
	_id: string;
	amount: number;
	amount_max: number | null;
	units: string;
	optional: boolean;
	is_specified: boolean;
	note: string | null;
	substitutes: {
		_id: string;
	}[];
};

type UpstreamCocktail = {
	_id: string;
	name: string;
	abv: number | null;
	tags: string[];
	glass: string | null;
	method: string | null;
	garnish: string | null;
	instructions: string;
	description: string | null;
	images: {
		uri: string;
		sort: number;
		copyright: string;
	}[];
	ingredients: UpstreamLine[];
};

type Upstream = {
	commit: string;
	cocktails: UpstreamCocktail[];
	ingredients: {
		_id: string;
		_parent_id: string | null;
		name: string;
		strength: number;
		sugar_g_per_ml: number | null;
		taste_descriptors: string[];
	}[];
};

/** Our corrections to upstream's ingredients, by id. */
type Overrides = {
	parentId: Record<string, string>;
	strength: Record<string, number>;
};

/** German by English string, except `ingredient`, which is keyed by id. */
type Translations = Record<
	'ingredient' | 'tag' | 'glass' | 'method' | 'unit',
	Record<string, string>
>;

export const UPSTREAM_REPOSITORY = 'bar-assistant/data';

export const UPSTREAM_URL = `https://github.com/${UPSTREAM_REPOSITORY}`;

const MILLILITRES_PER_OUNCE = 30;
const SWEETER_VARIANT_GRAMS_PER_LITRE = 100;

const UNIT_SPELLINGS = new Map([
	['dashes', 'dash'],
	['drops', 'drop'],
	['tsp', 'teaspoon'],
	['tablespoons', 'tablespoon'],
	['top', 'top-up'],
	['topup', 'top-up'],
	['leaves', 'leaf'],
	['sprigs', 'sprig'],
	['slices', 'slice'],
	['wedges', 'wedge'],
	['parts', 'part'],
	['scoops', 'scoop'],
	['stalks', 'stalk'],
]);

export function importCatalogue(
	upstream: Upstream,
	overrides: Overrides,
	translations: Translations,
): Catalogue {
	const ids = new Set(upstream.ingredients.map((ingredient) => ingredient._id));

	const unknownIds = [
		...Object.entries(overrides.parentId).flat(),
		...Object.keys(overrides.strength),
	].filter((id) => !ids.has(id));

	if (unknownIds.length > 0) {
		throw new Error(`The overrides name ids upstream does not have: ${unknownIds.join(', ')}`);
	}

	const ingredients = upstream.ingredients.map((ingredient) => ({
		id: ingredient._id,
		parentId: overrides.parentId[ingredient._id] ?? ingredient._parent_id,
		name: createName(ingredient.name, translations.ingredient[ingredient._id]),
		strength: overrides.strength[ingredient._id] ?? ingredient.strength,
		// Upstream names it per ml, but its values are g/L: simple syrup is 600.
		sugarGramsPerLitre: ingredient.sugar_g_per_ml,
		tasteDescriptors: ingredient.taste_descriptors.map((word) => word.toLowerCase()),
	}));

	const ingredientById = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient]));

	return {
		commit: upstream.commit,
		// Upstream holds some recipes twice under one name: kiwito and kiwito-2.
		cocktails: removeDuplicatesByKey(
			upstream.cocktails.map((cocktail) =>
				correctAbv(
					importCocktail(cocktail, upstream.commit, translations),
					overrides,
					ingredientById,
				),
			),
			({ name, lines }) => JSON.stringify([name, lines]),
		),
		ingredients,
	};
}

export function reportCatalogue(previous: Catalogue, next: Catalogue) {
	return {
		added: {
			cocktail: listIdsMissingFrom(previous.cocktails, next.cocktails),
			ingredient: listIdsMissingFrom(previous.ingredients, next.ingredients),
		},
		removed: {
			cocktail: listIdsMissingFrom(next.cocktails, previous.cocktails),
			ingredient: listIdsMissingFrom(next.ingredients, previous.ingredients),
		},
		untranslated: listUntranslated(next),
		sweeterVariants: listSweeterVariants(next),
	};
}

function importCocktail(
	cocktail: UpstreamCocktail,
	commit: string,
	translations: Translations,
): Cocktail {
	const [image] = cocktail.images.toSorted((first, second) => first.sort - second.sort);
	const file = image.uri.replace('file:///', '');

	return {
		id: cocktail._id,
		name: cocktail.name,
		abv: cocktail.abv,
		tags: cocktail.tags.map((tag) => createName(tag, translations.tag[tag])),
		glass:
			cocktail.glass === null
				? null
				: createName(cocktail.glass, translations.glass[cocktail.glass]),
		method:
			cocktail.method === null
				? null
				: createName(cocktail.method, translations.method[cocktail.method]),
		garnish: cocktail.garnish,
		instructions: cocktail.instructions,
		description: cocktail.description,
		photo: {
			url: `https://raw.githubusercontent.com/${UPSTREAM_REPOSITORY}/${commit}/data/cocktails/${cocktail._id}/${file}`,
			credit: image.copyright,
		},
		lines: cocktail.ingredients.map((line) => importLine(line, translations.unit)),
	};
}

/** Upstream reckoned `abv` with the strengths we correct, so a drink with such a bottle is reckoned again. */
function correctAbv(
	cocktail: Cocktail,
	overrides: Overrides,
	ingredientById: ReadonlyMap<string, Ingredient>,
): Cocktail {
	const isCorrected = cocktail.lines.some((line) =>
		Object.hasOwn(overrides.strength, line.ingredientId),
	);

	if (cocktail.abv === null || !isCorrected) return cocktail;

	return {
		...cocktail,
		// To two decimals, as upstream's.
		abv: Math.round(reckonAbv(cocktail, ingredientById) * 100) / 100,
	};
}

function importLine(line: UpstreamLine, unitTranslations: Record<string, string>): RecipeLine {
	const isOunces = line.units === 'oz';
	const factor = isOunces ? MILLILITRES_PER_OUNCE : 1;
	const unit = isOunces ? 'ml' : (UNIT_SPELLINGS.get(line.units) ?? line.units);

	return {
		ingredientId: line._id,
		amount: line.amount * factor,
		// Upstream writes 0 for "no range".
		amountMax: line.amount_max ? line.amount_max * factor : null,
		unit: createName(unit, unitTranslations[unit]),
		isOptional: line.optional,
		isSpecified: line.is_specified,
		substituteIds: line.substitutes.map((substitute) => substitute._id),
		note: line.note,
	};
}

function createName(en: string, de: string | undefined): TranslatableName {
	return de === undefined
		? {
				en,
			}
		: {
				en,
				de,
			};
}

function listUntranslated(catalogue: Catalogue) {
	const names = {
		tag: catalogue.cocktails.flatMap((cocktail) => cocktail.tags),
		glass: catalogue.cocktails.flatMap((cocktail) => cocktail.glass ?? []),
		method: catalogue.cocktails.flatMap((cocktail) => cocktail.method ?? []),
		unit: catalogue.cocktails.flatMap((cocktail) => cocktail.lines.map((line) => line.unit)),
	};

	return [
		...catalogue.ingredients
			.filter((ingredient) => ingredient.name.de === undefined)
			.map((ingredient) => ({
				kind: 'ingredient',
				key: ingredient.id,
			})),
		...Object.entries(names).flatMap(([kind, kindNames]) =>
			[...new Set(kindNames.filter((name) => name.de === undefined).map((name) => name.en))].map(
				(key) => ({
					kind,
					key,
				}),
			),
		),
	];
}

/** Variants of a parent some recipe names, sweet enough that standing in for it changes the drink. */
function listSweeterVariants(catalogue: Catalogue): string[] {
	const namedIds = new Set(
		catalogue.cocktails.flatMap((cocktail) => cocktail.lines.map((line) => line.ingredientId)),
	);

	const sugarById = new Map(
		catalogue.ingredients.map((ingredient) => [ingredient.id, ingredient.sugarGramsPerLitre]),
	);

	return catalogue.ingredients
		.filter(({ parentId, sugarGramsPerLitre }) => {
			if (parentId === null || !namedIds.has(parentId)) return false;

			const parentSugar = sugarById.get(parentId);

			return (
				sugarGramsPerLitre !== null &&
				parentSugar != null &&
				sugarGramsPerLitre - parentSugar >= SWEETER_VARIANT_GRAMS_PER_LITRE
			);
		})
		.map(({ id }) => id);
}
