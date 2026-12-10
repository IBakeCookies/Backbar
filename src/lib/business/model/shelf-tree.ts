import type { RecipeLine, TranslatableName } from '#lib/data/type/catalogue.ts';
import type { MatchingCatalogue } from '#lib/business/model/matching.ts';
import { createNameMatcher } from '#lib/business/utils/word-match.ts';
import { ASSUMED_INGREDIENT_ID, isTickable, listNamedIds } from '#lib/business/model/matching.ts';

type ShelfNode = {
	id: string;
	lineCount: number;
	isHeading: boolean;
	children: ShelfNode[];
};

/** How many recipe lines name each ingredient, substitutes aside. */
export function countLinesByIngredientId(
	cocktails: readonly {
		lines: readonly Pick<RecipeLine, 'ingredientId'>[];
	}[],
): Map<string, number> {
	const lineCountById = new Map<string, number>();

	for (const { ingredientId } of cocktails.flatMap((cocktail) => cocktail.lines)) {
		lineCountById.set(ingredientId, (lineCountById.get(ingredientId) ?? 0) + 1);
	}

	return lineCountById;
}

export function buildShelfTree(catalogue: MatchingCatalogue): ShelfNode[] {
	const lineCountById = countLinesByIngredientId(catalogue.cocktails);
	const namedIds = listNamedIds(catalogue.cocktails);

	const ingredientsByParentId = Map.groupBy(
		catalogue.ingredients,
		(ingredient) => ingredient.parentId,
	);

	function buildNodes(parentId: string | null): ShelfNode[] {
		return (ingredientsByParentId.get(parentId) ?? [])
			.filter(({ id }) => id !== ASSUMED_INGREDIENT_ID)
			.map(({ id }) => ({
				id,
				lineCount: lineCountById.get(id) ?? 0,
				isHeading: !isTickable(catalogue.ingredients, namedIds, id),
				children: buildNodes(id),
			}))
			.sort(
				(first, second) => second.lineCount - first.lineCount || (first.id < second.id ? -1 : 1),
			);
	}

	return buildNodes(null);
}

type ShelfRow = Omit<ShelfNode, 'children'> & {
	isFamilyStart: boolean;
};

/** `id` is the kind's ingredient; null is Other, the top-level ingredients without variants. */
type ShelfGroup = {
	id: string | null;
	rows: ShelfRow[];
};

function listFamily(node: ShelfNode): ShelfNode[] {
	return [node, ...node.children.flatMap(listFamily)];
}

function sortByLineCount(nodes: ShelfNode[]): ShelfNode[] {
	return nodes.toSorted((first, second) => second.lineCount - first.lineCount);
}

/**
 * Each family by line count, its label (a root no recipe can use) first;
 * the families by their busiest bottle.
 */
function listRows(families: ShelfNode[][]): ShelfRow[] {
	return families
		.map((family) => ({
			busiest: Math.max(...family.map((node) => node.lineCount)),
			rows: family[0].isHeading
				? [family[0], ...sortByLineCount(family.slice(1))]
				: sortByLineCount(family),
		}))
		.toSorted((first, second) => second.busiest - first.busiest)
		.flatMap(({ rows }) =>
			rows.map(({ id, lineCount, isHeading }, index) => ({
				id,
				lineCount,
				isHeading,
				isFamilyStart: index === 0,
			})),
		);
}

function countLines(group: ShelfGroup): number {
	return group.rows.reduce((sum, row) => sum + row.lineCount, 0);
}

export function listShelfGroups(tree: readonly ShelfNode[]): ShelfGroup[] {
	const kinds = tree.filter((node) => node.children.length > 0);

	const groups = kinds.map((kind) => ({
		id: kind.id,
		// The kind's own ingredient is a row only when ticking it fills a line.
		rows: listRows([...(kind.isHeading ? [] : [[kind]]), ...kind.children.map(listFamily)]),
	}));

	const other = {
		id: null,
		rows: listRows(tree.filter((node) => node.children.length === 0).map((node) => [node])),
	};

	return [
		...groups.toSorted((first, second) => countLines(second) - countLines(first)),
		other,
	].filter((group) => group.rows.length > 0);
}

/** Keeps the rows whose English or German name holds every word of the query. */
export function filterShelfGroups(
	groups: readonly ShelfGroup[],
	nameById: ReadonlyMap<string, TranslatableName>,
	query: string,
): ShelfGroup[] {
	const { isMatch } = createNameMatcher(query);

	return groups
		.map((group) => ({
			...group,
			rows: group.rows.filter((row) => {
				const name = nameById.get(row.id);

				return name !== undefined && isMatch(name);
			}),
		}))
		.filter((group) => group.rows.length > 0);
}
