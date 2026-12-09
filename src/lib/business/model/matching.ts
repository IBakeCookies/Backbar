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

/** One line of a recipe as its row reads: a stand-in names the bottle that fills it. */
export type RecipeRow<Line extends MatchingLine> = {
	line: Line;
} & (
	| {
			state: 'optional' | 'assumed' | 'owned' | 'missing';
	  }
	| {
			state: StandIn['via'];
			filledBy: string;
	  }
);

export const INTERCHANGEABLE_GROUPS: readonly (readonly string[])[] = [
	['cointreau', 'triple-sec', 'dry-curacao', 'orange-curacao'],
	['champagne', 'prosecco', 'sparkling-wine'],
	['tequila-blanco', 'tequila-reposado'],
	['lillet-blanc', 'cocchi-aperitivo-americano'],
	['brown-rum', 'dark-rum'],
	['creme-de-cacao-dark', 'creme-de-cacao-white'],
];

/** The last away list holds every cocktail missing this many or more. */
export const OPEN_ENDED_MISSING_COUNT = 4;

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

/** The ids some recipe asks for: its lines' and their substitutes'. */
export function listNamedIds(cocktails: MatchingCatalogue['cocktails']): Set<string> {
	return new Set(
		cocktails
			.flatMap((cocktail) => cocktail.lines)
			.flatMap((line) => [line.ingredientId, ...line.substituteIds]),
	);
}

/** Whether /shelf gives the bottle a box: ticking it fills a line some recipe names, and water is never ticked. */
export function isTickable(
	ingredients: MatchingCatalogue['ingredients'],
	namedIds: ReadonlySet<string>,
	ingredientId: string,
): boolean {
	return (
		ingredientId !== ASSUMED_INGREDIENT_ID &&
		expandShelf(ingredients, new Set([ingredientId]))
			.keys()
			.some((reachedId) => namedIds.has(reachedId))
	);
}

/** What one bottle also counts as, kept to `namedIds`, and the bottles /shelf can tick that replace it. */
export function listBottleStandIns(
	ingredients: MatchingCatalogue['ingredients'],
	namedIds: ReadonlySet<string>,
	ingredientId: string,
) {
	const reach = (id: string) => expandShelf(ingredients, new Set([id]));

	return {
		countsAsIds: [...reach(ingredientId).keys()].filter(
			(id) => id !== ingredientId && namedIds.has(id),
		),
		replacedByIds: ingredients
			.map(({ id }) => id)
			.filter(
				(id) =>
					id !== ingredientId &&
					reach(id).has(ingredientId) &&
					isTickable(ingredients, namedIds, id),
			),
	};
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

function isStandIn(line: FilledLine): line is StandIn {
	return line.via !== null;
}

function isMissing(line: MatchingLine, filledLine: FilledLine): boolean {
	return (
		filledLine.filledBy === null && !line.isOptional && line.ingredientId !== ASSUMED_INGREDIENT_ID
	);
}

export function matchCocktails(
	catalogue: MatchingCatalogue,
	shelf: ReadonlySet<string>,
): CocktailMatch[] {
	const bottleById = expandShelf(catalogue.ingredients, shelf);

	return catalogue.cocktails.map((cocktail) => {
		const lines = cocktail.lines.map((line) => fillLine(line, bottleById));

		const missing = cocktail.lines
			.filter((line, index) => isMissing(line, lines[index]))
			.map((line) => line.ingredientId);

		return {
			cocktailId: cocktail.id,
			missing: [...new Set(missing)],
			lines,
		};
	});
}

export function bucketMatches<Match extends CocktailMatch>(matches: readonly Match[]) {
	const matchesByMissingCount = Map.groupBy(matches, (match) =>
		Math.min(match.missing.length, OPEN_ENDED_MISSING_COUNT),
	);

	const getBucket = (missingCount: number) => matchesByMissingCount.get(missingCount) ?? [];

	return {
		ready: getBucket(0),
		away: {
			1: getBucket(1),
			2: getBucket(2),
			3: getBucket(3),
			[OPEN_ENDED_MISSING_COUNT]: getBucket(OPEN_ENDED_MISSING_COUNT),
		},
	};
}

/** The lines a bottle other than the one asked for fills, each ingredient and bottle pair once. */
export function listStandIns(lines: readonly FilledLine[]): StandIn[] {
	const standIns = lines.filter(isStandIn);

	return standIns.filter(
		(line, index) =>
			standIns.findIndex(
				(other) => other.ingredientId === line.ingredientId && other.filledBy === line.filledBy,
			) === index,
	);
}

/** One cocktail's match, each line as its row reads: optional and water lines say so whatever fills them. */
export function matchRecipe<Line extends MatchingLine>(
	ingredients: MatchingCatalogue['ingredients'],
	cocktail: Pick<Cocktail, 'id'> & {
		lines: readonly Line[];
	},
	shelf: ReadonlySet<string>,
) {
	const [{ missing, lines }] = matchCocktails(
		{
			ingredients,
			cocktails: [cocktail],
		},
		shelf,
	);

	const rows = cocktail.lines.map((line, index): RecipeRow<Line> => {
		const filledLine = lines[index];

		if (line.isOptional) {
			return {
				line,
				state: 'optional',
			};
		}

		if (line.ingredientId === ASSUMED_INGREDIENT_ID) {
			return {
				line,
				state: 'assumed',
			};
		}

		if (isStandIn(filledLine)) {
			return {
				line,
				state: filledLine.via,
				filledBy: filledLine.filledBy,
			};
		}

		return {
			line,
			state: isMissing(line, filledLine) ? 'missing' : 'owned',
		};
	});

	return {
		missing,
		rows,
	};
}
