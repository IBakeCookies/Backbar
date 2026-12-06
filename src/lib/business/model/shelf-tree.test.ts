/* Data for the `/shelf` list. The brief is in
   src/lib/business/model/matching.test.ts. */

import { describe, expect, it } from 'vitest';
import { catalogueFixture } from '#lib/business/model/catalogue.fixture.ts';
import { buildShelfTree } from '#lib/business/model/shelf-tree.ts';

type ShelfNode = ReturnType<typeof buildShelfTree>[number];

function findNode(nodes: readonly ShelfNode[], id: string): ShelfNode | undefined {
	for (const node of nodes) {
		if (node.id === id) return node;

		const found = findNode(node.children, id);

		if (found) return found;
	}

	return undefined;
}

function nodeOf(id: string): ShelfNode {
	const node = findNode(buildShelfTree(catalogueFixture), id);

	if (!node) throw new Error(`${id} is not in the tree`);

	return node;
}

describe('buildShelfTree', () => {
	it('roots the tree in the ingredients that have no parent', () => {
		const rootIds = buildShelfTree(catalogueFixture).map((node) => node.id);

		expect([...rootIds].sort()).toEqual(
			catalogueFixture.ingredients
				.filter((ingredient) => ingredient.parentId === null)
				.map((ingredient) => ingredient.id)
				.sort(),
		);
	});

	it('sorts siblings by how many recipe lines name them, most first', () => {
		expect(nodeOf('citrus-juice').children.map((node) => node.id)).toEqual([
			'lime-juice',
			'lemon-juice',
		]);
	});

	it('breaks a tie between siblings by id', () => {
		expect(nodeOf('tequila').children.map((node) => node.id)).toEqual([
			'tequila-blanco',
			'tequila-anejo',
			'tequila-reposado',
		]);
	});

	it('counts every recipe line that names exactly the ingredient', () => {
		expect(nodeOf('lime-juice').lineCount).toBe(9);
	});

	it('counts optional lines too', () => {
		expect(nodeOf('egg-white').lineCount).toBe(1);
	});

	it.each(['spirits', 'tequila', 'juices'])(
		'makes %s a heading, since ticking it could fill no recipe line',
		(id) => {
			expect(nodeOf(id).isHeading).toBe(true);
		},
	);

	it.each([
		['citrus-juice', 'a recipe names it'],
		['lime', 'it makes lime juice'],
		['dry-curacao', 'it stands in for orange curaçao'],
		['tequila-reposado', 'its group mate tequila blanco is named'],
		['rye-whiskey', 'a recipe allows it as a substitute'],
	])('lets %s be ticked because %s', (id) => {
		expect(nodeOf(id).isHeading).toBe(false);
	});
});
