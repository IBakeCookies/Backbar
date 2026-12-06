import type { MatchingCatalogue } from '#lib/business/model/matching.ts';
import { expandShelf } from '#lib/business/model/matching.ts';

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
