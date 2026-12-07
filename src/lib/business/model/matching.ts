import type { Cocktail, Ingredient, RecipeLine } from '#lib/data/type/catalogue.ts';
import { traceReach } from '#lib/business/utils/reach.ts';

export type MatchingCatalogue = {
	ingredients: readonly Pick<Ingredient, 'id' | 'parentId'>[];
	cocktails: readonly (Pick<Cocktail, 'id'> & {
		lines: readonly Pick<
			RecipeLine,
			'ingredientId' | 'isOptional' | 'isSpecified' | 'substituteIds'
		>[];
	})[];
};

type MatchingLine = MatchingCatalogue['cocktails'][number]['lines'][number];

type FilledLine = {
	ingredientId: string;
	filledBy: string | null;
	via: 'make' | 'substitute' | 'instead' | null;
};

type CocktailMatch = {
	cocktailId: string;
	missing: string[];
	lines: FilledLine[];
};

type StandIn = FilledLine & {
	filledBy: string;
	via: NonNullable<FilledLine['via']>;
};

export const INTERCHANGEABLE_GROUPS: readonly (readonly string[])[] = [
	['cointreau', 'triple-sec', 'dry-curacao', 'orange-curacao'],
	['champagne', 'prosecco', 'sparkling-wine'],
	['tequila-blanco', 'tequila-reposado'],
	['lillet-blanc', 'cocchi-aperitivo-americano'],
	['brown-rum', 'dark-rum'],
	['creme-de-cacao-dark', 'creme-de-cacao-white'],
];

/** Every kitchen has it, so it is never missing and never on the shelf. */
export const ASSUMED_INGREDIENT_ID = 'water';

export const MAKES: ReadonlyMap<string, string> = new Map([
	['lime', 'lime-juice'],
	['lemon', 'lemon-juice'],
	['orange', 'orange-juice'],
	['grapefruit', 'grapefruit-juice'],
	['sugar', 'simple-syrup'],
	['egg', 'egg-white'],
]);

const GROUP_BY_MEMBER = new Map(
	INTERCHANGEABLE_GROUPS.flatMap((group) => group.map((id) => [id, group] as const)),
);

/** Maps every id the shelf can stand in for to the shelf bottle it came from. */
export function expandShelf(
	ingredients: MatchingCatalogue['ingredients'],
	shelf: ReadonlySet<string>,
): Map<string, string> {
	const parentIdById = new Map(
		ingredients.map((ingredient) => [ingredient.id, ingredient.parentId]),
	);

	return traceReach(shelf, (id) =>
		[MAKES.get(id), parentIdById.get(id), ...(GROUP_BY_MEMBER.get(id) ?? [])].filter(
			(next) => next != null,
		),
	);
}

function fillLine(line: MatchingLine, bottleById: ReadonlyMap<string, string>): FilledLine {
	const { ingredientId } = line;
	const bottle = bottleById.get(ingredientId);

	if (bottle === ingredientId) {
		return {
			ingredientId,
			filledBy: bottle,
			via: null,
		};
	}

	if (line.isSpecified) {
		return {
			ingredientId,
			filledBy: null,
			via: null,
		};
	}

	if (bottle !== undefined) {
		return {
			ingredientId,
			filledBy: bottle,
			via: MAKES.get(bottle) === ingredientId ? 'make' : 'instead',
		};
	}

	const substitute = line.substituteIds
		.map((id) => bottleById.get(id))
		.find((found) => found !== undefined);

	return {
		ingredientId,
		filledBy: substitute ?? null,
		via: substitute === undefined ? null : 'substitute',
	};
}

export function matchCocktails(
	catalogue: MatchingCatalogue,
	shelf: ReadonlySet<string>,
): CocktailMatch[] {
	const bottleById = expandShelf(catalogue.ingredients, shelf);

	return catalogue.cocktails.map((cocktail) => {
		const lines = cocktail.lines.map((line) => fillLine(line, bottleById));

		const missing = cocktail.lines
			.filter(
				(line, index) =>
					lines[index].filledBy === null &&
					!line.isOptional &&
					line.ingredientId !== ASSUMED_INGREDIENT_ID,
			)
			.map((line) => line.ingredientId);

		return {
			cocktailId: cocktail.id,
			missing: [...new Set(missing)],
			lines,
		};
	});
}

export function bucketMatches<Match extends CocktailMatch>(matches: readonly Match[]) {
	const matchesByMissingCount = Map.groupBy(matches, (match) => match.missing.length);
	const getBucket = (missingCount: number) => matchesByMissingCount.get(missingCount) ?? [];

	return {
		ready: getBucket(0),
		away: {
			1: getBucket(1),
			2: getBucket(2),
			3: getBucket(3),
			4: getBucket(4),
		},
	};
}

/** The lines a bottle other than the one asked for fills, each ingredient and bottle pair once. */
export function listStandIns(lines: readonly FilledLine[]): StandIn[] {
	const standIns = lines.filter((line): line is StandIn => line.via !== null);

	return standIns.filter(
		(line, index) =>
			standIns.findIndex(
				(other) => other.ingredientId === line.ingredientId && other.filledBy === line.filledBy,
			) === index,
	);
}
