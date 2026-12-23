// A small catalogue for the matching and filter tests: real ids and the
// overridden parents, recipes cut down to the lines a rule needs.

const PARENTS: Record<string, string | null> = {
	spirits: null,
	tequila: 'spirits',
	'tequila-blanco': 'tequila',
	'tequila-reposado': 'tequila',
	'tequila-anejo': 'tequila',
	mezcal: 'spirits',
	'mezcal-espadin': 'mezcal',
	whiskey: 'spirits',
	'bourbon-whiskey': 'whiskey',
	'rye-whiskey': 'whiskey',
	gin: 'spirits',
	'old-tom-gin': 'gin',
	vodka: 'spirits',
	'vodka-citron': 'spirits',
	rum: 'spirits',
	'light-rum': 'rum',
	liqueurs: null,
	'orange-curacao': 'liqueurs',
	cointreau: 'orange-curacao',
	'triple-sec': 'orange-curacao',
	'dry-curacao': 'orange-curacao',
	juices: null,
	'citrus-juice': 'juices',
	'lime-juice': 'citrus-juice',
	'lemon-juice': 'citrus-juice',
	'fruits-and-vegetables': null,
	lime: 'fruits-and-vegetables',
	sweeteners: null,
	sugar: 'sweeteners',
	syrups: 'sweeteners',
	'simple-syrup': 'syrups',
	'agave-syrup': 'simple-syrup',
	dairy: null,
	egg: 'dairy',
	'egg-white': 'dairy',
	beverages: null,
	water: 'beverages',
	'club-soda': 'beverages',
	aperitif: null,
	campari: 'aperitif',
	'fortified-wine': null,
	'sweet-vermouth': 'fortified-wine',
	salt: null,
};

type FixtureLine = {
	ingredientId: string;
	amount: number;
	unit: {
		en: string;
		de: string;
	};
	isOptional: boolean;
	isSpecified: boolean;
	substituteIds: string[];
};

function line(ingredientId: string, change: Partial<FixtureLine> = {}): FixtureLine {
	return {
		ingredientId,
		amount: 30,
		unit: {
			en: 'ml',
			de: 'ml',
		},
		isOptional: false,
		isSpecified: false,
		substituteIds: [],
		...change,
	};
}

function cocktail(id: string, name: string, abv: number | null, lines: FixtureLine[]) {
	return {
		id,
		name,
		abv,
		lines,
	};
}

export const catalogueFixture = {
	// No sugar or words: a test that picks a taste gives its ingredients words.
	ingredients: Object.entries(PARENTS).map(([id, parentId]) => ({
		id,
		parentId,
		sugarGramsPerLitre: null,
		tasteDescriptors: [],
	})),
	cocktails: [
		cocktail('margarita', 'Margarita', 24, [
			line('tequila-blanco'),
			line('triple-sec'),
			line('lime-juice'),
			line('agave-syrup', {
				isOptional: true,
			}),
		]),
		cocktail('whiskey-sour', 'Whiskey Sour', 16, [
			line('bourbon-whiskey'),
			line('lemon-juice'),
			line('simple-syrup'),
			line('egg-white', {
				isOptional: true,
			}),
		]),
		cocktail('field-trip', 'Field Trip', 14.67, [
			line('mezcal', {
				isSpecified: true,
			}),
			line('lime-juice'),
		]),
		cocktail('boulevardier', 'Boulevardier', 26, [
			line('bourbon-whiskey', {
				substituteIds: ['rye-whiskey'],
			}),
			line('campari'),
			line('sweet-vermouth'),
		]),
		cocktail('daiquiri', 'Daiquiri', 18, [
			line('light-rum'),
			line('lime-juice'),
			line('simple-syrup', {
				substituteIds: ['sugar'],
			}),
		]),
		cocktail('gin-and-tom', 'Gin and Tom', 30, [line('gin'), line('old-tom-gin')]),
		cocktail('curacao-sour', 'Curaçao Sour', 15, [line('orange-curacao'), line('citrus-juice')]),
		cocktail('salty-lime', 'Salty Lime', 0, [line('lime-juice'), line('salt'), line('water')]),
		cocktail('sugar-rum', 'Sugar Rum', 30, [line('light-rum'), line('sugar')]),
		cocktail('double-lime', 'Double Lime', 0, [line('lime-juice'), line('lime-juice')]),
		cocktail('tom-sour', 'Tom Sour', 18, [line('old-tom-gin'), line('lemon-juice')]),
		cocktail('citron-sour', 'Citron Sour', 18, [line('vodka-citron'), line('lemon-juice')]),
		cocktail('mai-tai', 'Mai-Tai', 25, [
			line('light-rum'),
			line('lime-juice'),
			line('orange-curacao'),
		]),
		cocktail('pina-colada', 'Piña Colada', 13, [line('light-rum'), line('simple-syrup')]),
		cocktail('tommys-margarita', 'Tommy’s Margarita', 20, [
			line('tequila-blanco'),
			line('lime-juice'),
			line('agave-syrup'),
		]),
		cocktail('tonic-rickey', 'Tonic Rickey', 0.29, [
			line('lime-juice'),
			line('simple-syrup'),
			line('club-soda'),
		]),
		cocktail('reno', 'Reno', null, [line('campari'), line('sweet-vermouth')]),
		// Its id sorts after every other sour and its raw name after every ASCII name,
		// so only a sort by folded name puts it third among the sours.
		cocktail('z-ecume-sour', 'Écume Sour', 15, [line('campari')]),
		cocktail('dead-mans-handle', "Dead Man's Handle", 20, [line('light-rum')]),
		cocktail('five-away', 'Five Away', 20, [
			line('gin'),
			line('vodka'),
			line('light-rum'),
			line('campari'),
			line('sweet-vermouth'),
		]),
		// One line short of Five Away, and after it by name.
		cocktail('four-away', 'Four Away', 20, [
			line('vodka'),
			line('light-rum'),
			line('campari'),
			line('sweet-vermouth'),
		]),
	],
};
