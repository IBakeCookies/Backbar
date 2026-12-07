import type { TranslatableName } from '#lib/data/type/catalogue.ts';
import type { MatchingCatalogue } from '#lib/business/model/matching.ts';
import { createWordMatcher } from '#lib/business/utils/word-match.ts';
import { ASSUMED_INGREDIENT_ID, expandShelf } from '#lib/business/model/matching.ts';

type ShelfNode = {
	id: string;
	lineCount: number;
	isHeading: boolean;
	children: ShelfNode[];
};

export function buildShelfTree(catalogue: MatchingCatalogue): ShelfNode[] {
	const lines = catalogue.cocktails.flatMap((cocktail) => cocktail.lines);
	const linesByIngredientId = Map.groupBy(lines, (line) => line.ingredientId);
	const namedIds = new Set(lines.flatMap((line) => [line.ingredientId, ...line.substituteIds]));

	const ingredientsByParentId = Map.groupBy(
		catalogue.ingredients,
		(ingredient) => ingredient.parentId,
	);

	function buildNodes(parentId: string | null): ShelfNode[] {
		return (ingredientsByParentId.get(parentId) ?? [])
			.filter(({ id }) => id !== ASSUMED_INGREDIENT_ID)
			.map(({ id }) => ({
				id,
				lineCount: linesByIngredientId.get(id)?.length ?? 0,
				isHeading: !expandShelf(catalogue.ingredients, new Set([id]))
					.keys()
					.some((reachedId) => namedIds.has(reachedId)),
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

/** Each family by line count, the families by their busiest bottle. */
function listRows(families: ShelfNode[][]): ShelfRow[] {
	return families
		.map((family) => family.toSorted((first, second) => second.lineCount - first.lineCount))
		.toSorted((first, second) => second[0].lineCount - first[0].lineCount)
		.flatMap((family) =>
			family.map(({ id, lineCount, isHeading }, index) => ({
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
	const isMatch = createWordMatcher(query);

	return groups
		.map((group) => ({
			...group,
			rows: group.rows.filter((row) => {
				const name = nameById.get(row.id);

				return (
					name !== undefined && (isMatch(name.en) || (name.de !== undefined && isMatch(name.de)))
				);
			}),
		}))
		.filter((group) => group.rows.length > 0);
}
