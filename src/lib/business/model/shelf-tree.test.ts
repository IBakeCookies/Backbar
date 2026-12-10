// Data for the `/shelf` list.

import { describe, expect, it } from 'vitest';
import { catalogueFixture } from '#lib/business/model/catalogue.fixture.ts';
import {
	buildShelfTree,
	filterShelfGroups,
	listShelfGroups,
} from '#lib/business/model/shelf-tree.ts';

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

	it('leaves out water, which no recipe counts as missing', () => {
		expect(findNode(buildShelfTree(catalogueFixture), 'water')).toBeUndefined();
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

// The list /shelf renders: built from a hand-made tree so line counts are explicit.

function node(
	id: string,
	lineCount: number,
	children: ShelfNode[] = [],
	isHeading = lineCount === 0,
): ShelfNode {
	return {
		id,
		lineCount,
		isHeading,
		children,
	};
}

// Salt outnumbers every group, so only an Other pinned last passes. Añejo and
// Bitters fill lines that never name them, so isHeading must come from the tree.
const SHELF_TREE = [
	node('spirits', 0, [
		node('tequila', 1, [
			node('tequila-blanco', 47),
			node('tequila-reposado', 19),
			node('tequila-anejo', 0, [], false),
		]),
		node('gin', 138, [node('old-tom-gin', 2)]),
		node('whiskey', 8, [node('bourbon-whiskey', 51, [node('wheated-bourbon', 3)])]),
	]),
	node('bitters', 0, [node('aromatic-bitters', 300)], false),
	node('juices', 0, [node('lime-juice', 200)]),
	node('salt', 400),
	node('fish-sauce', 0),
];

function groupOf(id: string | null) {
	const group = listShelfGroups(SHELF_TREE).find((candidate) => candidate.id === id);

	if (!group) throw new Error(`${id} is not a group`);

	return group;
}

function rowIdsOf(id: string | null) {
	return groupOf(id).rows.map((row) => row.id);
}

describe('listShelfGroups', () => {
	it('makes a group of each top-level ingredient that has variants', () => {
		const groupIds = listShelfGroups(SHELF_TREE)
			.map((group) => group.id)
			.filter((id) => id !== null);

		expect(groupIds.toSorted()).toEqual(['bitters', 'juices', 'spirits']);
	});

	it('orders the groups by how many recipe lines name their rows, most first', () => {
		expect(listShelfGroups(SHELF_TREE).map((group) => group.id)).toEqual([
			'bitters',
			'spirits',
			'juices',
			null,
		]);
	});

	it('gathers the top-level ingredients without variants in a last group, Other', () => {
		expect(listShelfGroups(SHELF_TREE).at(-1)).toMatchObject({
			id: null,
			rows: [
				{
					id: 'salt',
				},
				{
					id: 'fish-sauce',
				},
			],
		});
	});

	it('keeps a family together, by line count, so Tequila Blanco comes before Tequila', () => {
		expect(rowIdsOf('spirits').filter((id) => id.startsWith('tequila'))).toEqual([
			'tequila-blanco',
			'tequila-reposado',
			'tequila',
			'tequila-anejo',
		]);
	});

	it('puts a variant at any depth into its family', () => {
		const rowIds = rowIdsOf('spirits');

		expect(
			rowIds.slice(rowIds.indexOf('bourbon-whiskey'), rowIds.indexOf('bourbon-whiskey') + 3),
		).toEqual(['bourbon-whiskey', 'whiskey', 'wheated-bourbon']);
	});

	it('orders the families in a group by their busiest bottle', () => {
		const familyStarts = groupOf('spirits')
			.rows.filter((row) => row.isFamilyStart)
			.map((row) => row.id);

		expect(familyStarts).toEqual(['gin', 'bourbon-whiskey', 'tequila-blanco']);
	});

	it("lists a group's own ingredient as a row when a recipe can use it", () => {
		expect(rowIdsOf('bitters')).toEqual(['aromatic-bitters', 'bitters']);
	});

	it("leaves out a group's own ingredient that fills nothing", () => {
		expect(rowIdsOf('spirits')).not.toContain('spirits');
	});

	it('keeps whether a row can be ticked', () => {
		const rows = [...groupOf('spirits').rows, ...groupOf(null).rows];
		const isHeadingOf = (id: string) => rows.find((row) => row.id === id)?.isHeading;

		expect([isHeadingOf('tequila-anejo'), isHeadingOf('fish-sauce')]).toEqual([false, true]);
	});
});

/* A family whose own ingredient fills no line (Citrus juice, Syrups) shows it
   as a label above its bottles, not below them. */
describe("listShelfGroups, a family's label", () => {
	const LABELLED_TREE = [
		node('juices', 0, [
			node('citrus-juice', 0, [node('lime-juice', 200), node('lemon-juice', 150)]),
			node('pineapple-juice', 30),
		]),
	];

	function labelledRowsOf() {
		return listShelfGroups(LABELLED_TREE)[0].rows;
	}

	it('lists the label above its bottles, so Citrus juice comes before Lime juice', () => {
		expect(
			labelledRowsOf()
				.map((row) => row.id)
				.slice(0, 3),
		).toEqual(['citrus-juice', 'lime-juice', 'lemon-juice']);
	});

	it('starts a labelled family at its label', () => {
		expect(
			labelledRowsOf()
				.filter((row) => row.isFamilyStart)
				.map((row) => row.id),
		).toEqual(['citrus-juice', 'pineapple-juice']);
	});
});

const NAME_BY_ID = new Map([
	[
		'lime-juice',
		{
			en: 'Lime juice',
			de: 'Limettensaft',
		},
	],
	[
		'gin',
		{
			en: 'Gin',
			de: 'Gin',
		},
	],
	[
		'old-tom-gin',
		{
			en: 'Old Tom Gin',
		},
	],
]);

describe('filterShelfGroups', () => {
	function listGroups() {
		return listShelfGroups([
			node('spirits', 0, [node('gin', 138, [node('old-tom-gin', 2)])]),
			node('juices', 0, [node('lime-juice', 200)]),
		]);
	}

	function filterRowIds(query: string) {
		return filterShelfGroups(listGroups(), NAME_BY_ID, query).flatMap((group) =>
			group.rows.map((row) => row.id),
		);
	}

	it('keeps the rows whose name holds every typed word', () => {
		expect(filterRowIds('juice lime')).toEqual(['lime-juice']);
	});

	it('finds a row by its German name too', () => {
		expect(filterRowIds('limettensaft')).toEqual(['lime-juice']);
	});

	it('finds a row with no German name by its English one', () => {
		expect(filterRowIds('old tom')).toEqual(['old-tom-gin']);
	});

	it('drops a group left with no row', () => {
		expect(filterShelfGroups(listGroups(), NAME_BY_ID, 'gin').map((group) => group.id)).toEqual([
			'spirits',
		]);
	});

	it('keeps every row for an empty query', () => {
		expect(filterShelfGroups(listGroups(), NAME_BY_ID, ' ')).toEqual(listGroups());
	});
});
