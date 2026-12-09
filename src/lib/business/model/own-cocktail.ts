import type {
	Cocktail,
	Ingredient,
	RecipeLine,
	TranslatableName,
} from '#lib/data/type/catalogue.ts';
import type { OwnCocktail } from '#lib/data/type/own-cocktail.ts';
import { addUnitPlurals } from '#lib/data/utils/unit-plural.ts';
import { sumNumbers } from '#lib/business/utils/sum.ts';
import { tallyTop } from '#lib/business/utils/tally.ts';
import { ML_UNIT, TOP_UP_UNIT } from '#lib/business/utils/unit.ts';

// What the method waters a drink down by, as upstream reckons it.
const DILUTION_BY_METHOD = new Map([
	['Shake', 1.25],
	['Blend', 1.25],
	['Stir', 1.2],
	['Build', 1.1],
	['Muddle', 1.1],
	['Layer', 1],
]);

type StrengthRecipe = {
	method: TranslatableName | null;
	lines: readonly Pick<RecipeLine, 'ingredientId' | 'amount' | 'unit'>[];
};

/** The drink's strength from its ml lines; null with a top-up, no ml line, or a method the table lacks. */
export function estimateAbv(
	{ method, lines }: StrengthRecipe,
	ingredientById: ReadonlyMap<string, Pick<Ingredient, 'strength'>>,
): number | null {
	const dilution = method === null ? undefined : DILUTION_BY_METHOD.get(method.en);
	const measuredLines = lines.filter((line) => line.unit.en === ML_UNIT);

	if (
		dilution === undefined ||
		measuredLines.length === 0 ||
		lines.some((line) => line.unit.en === TOP_UP_UNIT)
	) {
		return null;
	}

	const alcohol = sumNumbers(
		// Own lines name catalogue ingredients, checked on read.
		measuredLines.map((line) => line.amount * ingredientById.get(line.ingredientId)!.strength),
	);

	return alcohol / (sumNumbers(measuredLines.map((line) => line.amount)) * dilution);
}

function isTranslatableName(value: unknown): value is TranslatableName {
	if (typeof value !== 'object' || value === null) return false;

	const { en, de } = value as Record<string, unknown>;

	return typeof en === 'string' && (de === undefined || typeof de === 'string');
}

function isOwnLine(
	value: unknown,
	ingredientById: ReadonlyMap<string, unknown>,
): value is OwnCocktail['lines'][number] {
	if (typeof value !== 'object' || value === null) return false;

	const { ingredientId, amount, unit, isOptional } = value as Record<string, unknown>;

	return (
		typeof ingredientId === 'string' &&
		ingredientById.has(ingredientId) &&
		typeof amount === 'number' &&
		amount > 0 &&
		isTranslatableName(unit) &&
		typeof isOptional === 'boolean'
	);
}

/** Whether a cocktail, saved or about to be, is one the app can read: what Save waits for and every read checks. */
export function isOwnCocktailRecord(
	value: unknown,
	ingredientById: ReadonlyMap<string, unknown>,
): value is OwnCocktail {
	if (typeof value !== 'object' || value === null) return false;

	const { id, name, method, instructions, lines } = value as Record<string, unknown>;

	// With no line it would be ready on every shelf; one line the catalogue lacks drops it whole.
	return (
		typeof id === 'string' &&
		typeof name === 'string' &&
		name.trim() !== '' &&
		isTranslatableName(method) &&
		typeof instructions === 'string' &&
		Array.isArray(lines) &&
		lines.length > 0 &&
		lines.every((line) => isOwnLine(line, ingredientById))
	);
}

/**
 * Own cocktails outlive catalogue updates and hand edits: keep each one whose lines all name an
 * ingredient the catalogue still has, read as a recipe. An id in `takenIds` or on an earlier entry
 * would key two cocktails alike, so that entry is dropped.
 */
export function resolveOwnCocktails(
	stored: unknown,
	ingredientById: ReadonlyMap<string, Pick<Ingredient, 'strength'>>,
	takenIds: ReadonlySet<string> = new Set(),
): Cocktail[] {
	if (!Array.isArray(stored)) return [];

	const usedIds = new Set(takenIds);

	return stored
		.filter((entry): entry is OwnCocktail => {
			if (!isOwnCocktailRecord(entry, ingredientById) || usedIds.has(entry.id)) return false;

			usedIds.add(entry.id);

			return true;
		})
		.map(({ id, name, method, instructions, lines }) =>
			addUnitPlurals({
				id,
				name,
				abv: estimateAbv(
					{
						method,
						lines,
					},
					ingredientById,
				),
				tags: [],
				glass: null,
				method,
				garnish: null,
				instructions,
				description: null,
				photo: null,
				lines: lines.map(({ ingredientId, amount, unit, isOptional }) => ({
					ingredientId,
					amount,
					amountMax: null,
					unit,
					isOptional,
					isSpecified: false,
					substituteIds: [],
					note: null,
				})),
			}),
		);
}

/** What is saved of an own cocktail: what was entered, nothing derived. */
export function pickOwnCocktail({ id, name, method, instructions, lines }: Cocktail): OwnCocktail {
	return {
		id,
		name,
		// Read through `resolveOwnCocktails`, which keeps only a cocktail with a method.
		method: method!,
		instructions,
		lines: lines.map(({ ingredientId, amount, unit, isOptional }) => ({
			ingredientId,
			amount,
			unit,
			isOptional,
		})),
	};
}

/** Most used first: Shake and ml, what a new cocktail starts on. */
function rankByUse(names: TranslatableName[]) {
	return tallyTop(names, (name) => name.en, Infinity).map(({ item }) => item);
}

/** The methods and unit words the catalogue's recipes use: what an own cocktail picks from. */
export function listRecipeWords(cocktails: readonly Pick<Cocktail, 'method' | 'lines'>[]) {
	return {
		methods: rankByUse(cocktails.flatMap((cocktail) => cocktail.method ?? [])),
		units: rankByUse(cocktails.flatMap((cocktail) => cocktail.lines.map((line) => line.unit))),
	};
}
