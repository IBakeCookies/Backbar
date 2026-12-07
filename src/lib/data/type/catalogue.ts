/** `de` is absent until de.json has an entry; falling back to `en` is the reader's job. */
export type TranslatableName = {
	en: string;
	de?: string;
};

export type Ingredient = {
	id: string;
	parentId: string | null;
	name: TranslatableName;
	strength: number;
	sugarGramsPerLitre: number | null;
	tasteDescriptors: string[];
};

export type RecipeLine = {
	ingredientId: string;
	amount: number;
	amountMax: number | null;
	unit: TranslatableName;
	/** Merged on read from `catalogue/unit-plural.json`; absent where the unit has no plural. */
	unitPlural?: TranslatableName;
	isOptional: boolean;
	isSpecified: boolean;
	substituteIds: string[];
	note: string | null;
};

export type Photo = {
	url: string;
	credit: string;
};

export type Cocktail = {
	id: string;
	name: string;
	abv: number | null;
	tags: TranslatableName[];
	glass: TranslatableName | null;
	method: TranslatableName | null;
	garnish: string | null;
	instructions: string;
	description: string | null;
	photo: Photo | null;
	lines: RecipeLine[];
};

export type Catalogue = {
	commit: string;
	cocktails: Cocktail[];
	ingredients: Ingredient[];
};
