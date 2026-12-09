import type { Catalogue, Cocktail } from '#lib/data/type/catalogue.ts';
import type { OwnCocktail } from '#lib/data/type/own-cocktail.ts';
import type { Rating } from '#lib/data/type/rating.ts';
import type { AddressParams } from '#lib/business/model/cocktail-address.ts';
import { getContext, onMount, setContext } from 'svelte';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { logError, logWarning } from '#lib/logger.ts';
import * as barRepository from '#lib/data/repository/bar-repository.ts';
import * as catalogueRepository from '#lib/data/repository/catalogue-repository.ts';
import * as ownCocktailRepository from '#lib/data/repository/own-cocktail-repository.ts';
import * as ratingRepository from '#lib/data/repository/rating-repository.ts';
import * as shelfRepository from '#lib/data/repository/shelf-repository.ts';
import { createId } from '#lib/business/utils/id.ts';
import { compareCocktailsByName } from '#lib/business/model/cocktail-filter.ts';
import {
	listCocktailBuckets,
	searchCocktails,
	type ListFilter,
} from '#lib/business/model/cocktail-list.ts';
import { readBarFile, writeBarFile } from '#lib/business/model/bar-file.ts';
import { readCocktailAddress, writeCocktailAddress } from '#lib/business/model/cocktail-address.ts';
import { rankBusiestBottles } from '#lib/business/model/busiest-bottle.ts';
import { suggestIngredients } from '#lib/business/model/ingredient-suggestion.ts';
import { matchCocktails, matchRecipe } from '#lib/business/model/matching.ts';
import {
	isOwnCocktailRecord,
	listRecipeWords,
	pickOwnCocktail,
	resolveOwnCocktails,
} from '#lib/business/model/own-cocktail.ts';
import { resolveRatings } from '#lib/business/model/rating.ts';
import { resolveShelf } from '#lib/business/model/shelf.ts';
import { listSimilarCocktails } from '#lib/business/model/similar-cocktail.ts';
import {
	buildShelfTree,
	filterShelfGroups,
	listShelfGroups,
} from '#lib/business/model/shelf-tree.ts';
import { getPreferredStrength, rankTags } from '#lib/business/model/taste-profile.ts';
import { rankUnlocks } from '#lib/business/model/unlock-ranking.ts';

const CONTEXT_KEY = Symbol();

// Until the catalogue loads, every list is empty.
const EMPTY_CATALOGUE = {
	ingredients: [],
	cocktails: [],
};

/** Raises the notice that the shelf and ratings are not being saved. */
type ReportStorageError = () => void;

/**
 * The catalogue with the cocktails the user added, the bottles ticked on it and
 * the cocktails rated. Reads in the browser only: there is no IndexedDB during
 * SSR, so the server paints the loading state.
 */
export class ShelfStore {
	#reportStorageError: ReportStorageError;
	#hasReportedStorageError = false;
	// After a failed read nothing is saved, as the notice tells the user: changes are lost on reload.
	#canSave = true;

	#loadedCatalogue = $state.raw<Catalogue>();
	#ownCocktails = $state.raw<Cocktail[]>([]);
	readonly #shelf = new SvelteSet<string>();
	readonly #ratings = new SvelteMap<string, Rating>();
	#isLoaded = $state(false);

	// Own cocktails join the catalogue, so every list, Buy next, Similar and the stats see them.
	#catalogue = $derived(
		this.#loadedCatalogue && {
			...this.#loadedCatalogue,
			cocktails: [...this.#loadedCatalogue.cocktails, ...this.#ownCocktails],
		},
	);

	#ingredientById = $derived(
		new SvelteMap(
			this.#loadedCatalogue?.ingredients.map((ingredient) => [ingredient.id, ingredient]),
		),
	);

	#recipeWords = $derived(listRecipeWords(this.#loadedCatalogue?.cocktails ?? []));

	#dislikedIds = $derived(
		new SvelteSet(
			[...this.#ratings]
				.filter(([, rating]) => rating === 'dislike')
				.map(([cocktailId]) => cocktailId),
		),
	);

	// What the lists, their counts and Buy next read: a disliked cocktail stays out of them.
	#listedCatalogue = $derived(
		this.#catalogue
			? {
					...this.#catalogue,
					cocktails: this.#catalogue.cocktails.filter(
						(cocktail) => !this.#dislikedIds.has(cocktail.id),
					),
				}
			: EMPTY_CATALOGUE,
	);

	#groups = $derived(this.#catalogue ? listShelfGroups(buildShelfTree(this.#catalogue)) : []);

	#nameById = $derived(
		new SvelteMap(
			this.#catalogue?.ingredients.map((ingredient) => [ingredient.id, ingredient.name]),
		),
	);

	#cocktailById = $derived(
		new SvelteMap(this.#catalogue?.cocktails.map((cocktail) => [cocktail.id, cocktail])),
	);

	#buckets = $derived(listCocktailBuckets(this.#listedCatalogue, this.#shelf));

	#likedCocktails = $derived(this.#listRatedCocktails('like'));

	#dislikedCocktails = $derived(this.#listRatedCocktails('dislike'));

	#unlockRanking = $derived(rankUnlocks(this.#listedCatalogue, this.#shelf));

	constructor(reportStorageError: ReportStorageError) {
		this.#reportStorageError = reportStorageError;

		onMount(() => {
			this.#load().catch((error: unknown) => logError('Failed to load the catalogue', error));
		});
	}

	async #load() {
		// Storage refused: the visit starts with no ticks, ratings or own cocktails, and all still work.
		const [catalogue, storedShelf, storedRatings, storedOwnCocktails] = await Promise.all([
			catalogueRepository.$readCatalogue(),
			shelfRepository
				.$readShelf()
				.catch((error: unknown) => this.#onReadError('Failed to read the shelf', error)),
			ratingRepository
				.$readRatings()
				.catch((error: unknown) => this.#onReadError('Failed to read the ratings', error)),
			ownCocktailRepository
				.$readOwnCocktails()
				.catch((error: unknown) => this.#onReadError('Failed to read the own cocktails', error)),
		]);

		this.#loadedCatalogue = catalogue;
		this.#replaceBar(storedShelf, storedRatings, storedOwnCocktails);
		this.#isLoaded = true;
	}

	/** Holds the given bar, stored or imported, kept to what the loaded catalogue has; hands back what it now holds. */
	#replaceBar(givenShelf: unknown, givenRatings: unknown, givenOwnCocktails: unknown) {
		// First, so the ratings resolve against a catalogue that has them.
		this.#ownCocktails = resolveOwnCocktails(
			givenOwnCocktails,
			this.#ingredientById,
			new SvelteSet(this.#loadedCatalogue!.cocktails.map((cocktail) => cocktail.id)),
		);

		const { ingredients, cocktails } = this.#catalogue!;
		const ingredientIds = new SvelteSet(ingredients.map((ingredient) => ingredient.id));
		const shelf = resolveShelf(givenShelf, ingredientIds);
		const cocktailIds = new SvelteSet(cocktails.map((cocktail) => cocktail.id));
		const ratings = resolveRatings(givenRatings, cocktailIds);

		this.#shelf.clear();

		for (const ingredientId of shelf) this.#shelf.add(ingredientId);

		this.#ratings.clear();

		for (const [cocktailId, rating] of ratings) this.#ratings.set(cocktailId, rating);

		return {
			shelf,
			ratings,
			ownCocktails: this.#ownCocktails,
		};
	}

	#onReadError(message: string, error: unknown) {
		this.#canSave = false;
		this.#onStorageError(message, error);

		return [];
	}

	/** Every failure logs; only the first one per page load notifies. */
	#onStorageError(message: string, error: unknown) {
		logWarning(message, error);

		if (this.#hasReportedStorageError) return;

		this.#hasReportedStorageError = true;
		this.#reportStorageError();
	}

	/** Writes only this ingredient's tick, so another tab's ticks stay as it left them. */
	#saveIngredient(ingredientId: string) {
		if (!this.#canSave) return;

		const save = this.#shelf.has(ingredientId)
			? shelfRepository.$updateShelfIngredient
			: shelfRepository.$deleteShelfIngredient;

		save(ingredientId).catch((error: unknown) =>
			this.#onStorageError('Failed to save the shelf', error),
		);
	}

	/** Writes only this cocktail's rating, so another tab's ratings stay as it left them. */
	#saveRating(cocktailId: string) {
		if (!this.#canSave) return;

		const rating = this.#ratings.get(cocktailId);

		const save =
			rating === undefined
				? ratingRepository.$deleteRating(cocktailId)
				: ratingRepository.$updateRating(cocktailId, rating);

		save.catch((error: unknown) => this.#onStorageError('Failed to save the rating', error));
	}

	get isLoaded() {
		return this.#isLoaded;
	}

	get bottleCount() {
		return this.#shelf.size;
	}

	get readyCount() {
		return this.#buckets.ready.length;
	}

	/** Ready now, unfiltered, in /cocktails' order. */
	get readyMatches() {
		return this.#buckets.ready;
	}

	/** Lazy: only a reader pays for the ranking. */
	get unlockRanking() {
		return this.#unlockRanking;
	}

	get oneAwayCount() {
		return this.#buckets.away[1].length;
	}

	/** The lists the filter narrows, each beside its unfiltered size for "N of M". */
	filterBuckets(filter: ListFilter) {
		const { ready, away } = listCocktailBuckets(this.#listedCatalogue, this.#shelf, filter);
		// Both bucketings key `away` by the same missing counts, in the same order.
		const allAway = Object.values(this.#buckets.away);

		return {
			ready: {
				matches: ready,
				totalCount: this.#buckets.ready.length,
			},
			away: Object.entries(away).map(([missingCount, matches], index) => ({
				missingCount: Number(missingCount),
				matches,
				totalCount: allAway[index].length,
			})),
		};
	}

	search(query: string, filter?: ListFilter) {
		return searchCocktails(this.#catalogue ?? EMPTY_CATALOGUE, this.#shelf, query, filter);
	}

	/** /cocktails' search and filter from its address; an ingredient counts only once the catalogue has loaded and has it. */
	readCocktailAddress(searchParams: AddressParams) {
		return readCocktailAddress(searchParams, new SvelteSet(this.#nameById.keys()));
	}

	writeCocktailAddress(query: string, filter: ListFilter) {
		return writeCocktailAddress(query, filter);
	}

	/** What an ingredient picker offers for the typed text, past the ids it already holds. */
	suggestIngredients(query: string, chosenIds: readonly string[]) {
		return suggestIngredients(this.#catalogue ?? EMPTY_CATALOGUE, query, chosenIds);
	}

	has(ingredientId: string): boolean {
		return this.#shelf.has(ingredientId);
	}

	/** Ids come from this catalogue, so every one has a name. */
	getName(ingredientId: string) {
		return this.#nameById.get(ingredientId)!;
	}

	/** Ids come from this catalogue, so every one has a cocktail. */
	getCocktail(cocktailId: string) {
		return this.#cocktailById.get(cocktailId)!;
	}

	/** A cocktail with what fills each of its lines; undefined for an id the catalogue lacks, and until it loads. */
	matchCocktail(cocktailId: string) {
		const cocktail = this.#cocktailById.get(cocktailId);

		if (cocktail === undefined) return undefined;

		return {
			cocktail,
			// A cocktail is only found once the catalogue has loaded.
			...matchRecipe(this.#catalogue!.ingredients, cocktail, this.#shelf),
		};
	}

	/** Each cocktail's missing count, as its card counts it, in its order. The cocktails come from the loaded catalogue. */
	#countMissing(cocktails: Cocktail[]) {
		return matchCocktails(
			{
				ingredients: this.#catalogue!.ingredients,
				cocktails,
			},
			this.#shelf,
		).map((match) => match.missing.length);
	}

	/** The cocktails most like a found one, each beside its missing count. */
	listSimilarCocktails(cocktailId: string) {
		// A cocktail is only found once the catalogue has loaded.
		const similarCocktails = listSimilarCocktails(this.#catalogue!, cocktailId, this.#dislikedIds);
		const cocktails = similarCocktails.map((similar) => this.getCocktail(similar.cocktailId));
		const missingCounts = this.#countMissing(cocktails);

		return similarCocktails.map((similar, index) => ({
			cocktail: cocktails[index],
			sharedIds: similar.sharedIds,
			missingCount: missingCounts[index],
		}));
	}

	filterGroups(query: string) {
		return filterShelfGroups(this.#groups, this.#nameById, query);
	}

	/** The methods the catalogue's recipes use, most used first. */
	get methods() {
		return this.#recipeWords.methods;
	}

	/** The unit words the catalogue's recipes use, most used first. */
	get units() {
		return this.#recipeWords.units;
	}

	isOwnCocktail(cocktailId: string): boolean {
		return this.#ownCocktails.some((cocktail) => cocktail.id === cocktailId);
	}

	/** Whether `addOwnCocktail` would keep the cocktail as entered: the check every read makes. */
	canAddOwnCocktail(entered: Omit<OwnCocktail, 'id'>): boolean {
		return isOwnCocktailRecord(
			{
				id: '',
				...entered,
			},
			this.#ingredientById,
		);
	}

	/** Adds the cocktail as entered and hands back its new id. Needs the catalogue loaded. */
	addOwnCocktail(entered: Omit<OwnCocktail, 'id'>): string {
		const ownCocktail = {
			id: createId(),
			...entered,
		};

		this.#ownCocktails = [
			...this.#ownCocktails,
			...resolveOwnCocktails([ownCocktail], this.#ingredientById),
		];

		if (this.#canSave) {
			ownCocktailRepository
				.$updateOwnCocktail(ownCocktail)
				.catch((error: unknown) => this.#onStorageError('Failed to save the cocktail', error));
		}

		return ownCocktail.id;
	}

	/** Deletes an own cocktail and its rating with it. */
	deleteOwnCocktail(cocktailId: string): void {
		this.#ownCocktails = this.#ownCocktails.filter((cocktail) => cocktail.id !== cocktailId);
		this.#ratings.delete(cocktailId);
		this.#saveRating(cocktailId);

		if (!this.#canSave) return;

		ownCocktailRepository
			.$deleteOwnCocktail(cocktailId)
			.catch((error: unknown) => this.#onStorageError('Failed to delete the cocktail', error));
	}

	/** Undefined for a cocktail not rated. */
	getRating(cocktailId: string) {
		return this.#ratings.get(cocktailId);
	}

	/** The cocktails rated so, in name order. */
	#listRatedCocktails(rating: Rating) {
		return [...this.#ratings]
			.filter(([, cocktailRating]) => cocktailRating === rating)
			.map(([cocktailId]) => this.getCocktail(cocktailId))
			.toSorted(compareCocktailsByName);
	}

	/** In name order, each beside its missing count. */
	get likedCocktails() {
		const missingCounts = this.#countMissing(this.#likedCocktails);

		return this.#likedCocktails.map((cocktail, index) => ({
			cocktail,
			missingCount: missingCounts[index],
		}));
	}

	/** In name order. */
	get dislikedCocktails() {
		return this.#dislikedCocktails;
	}

	get likedTags() {
		return rankTags(this.#likedCocktails);
	}

	get dislikedTags() {
		return rankTags(this.#dislikedCocktails);
	}

	get preferredStrength() {
		return getPreferredStrength(this.#likedCocktails);
	}

	get busiestBottles() {
		return rankBusiestBottles(this.#listedCatalogue, this.#shelf).map((bottle) => ({
			...bottle,
			name: this.getName(bottle.ingredientId),
		}));
	}

	/** Every cocktail in the catalogue, a disliked one included. */
	get cocktailCount() {
		return this.#cocktailById.size;
	}

	/** Ready now, of every cocktail in the catalogue. */
	get readyShare() {
		return this.readyCount / this.cocktailCount;
	}

	/** Rates the cocktail, replacing its other rating; the rating it already has is taken back. */
	toggleRating(cocktailId: string, rating: Rating): void {
		if (this.#ratings.get(cocktailId) === rating) this.#ratings.delete(cocktailId);
		else this.#ratings.set(cocktailId, rating);

		this.#saveRating(cocktailId);
	}

	/** A heading row is never owned: it has no tick. */
	#isOwned(row: { id: string; isHeading: boolean }) {
		return !row.isHeading && this.#shelf.has(row.id);
	}

	/** Owned of tickable rows, over the whole group whatever the filter shows. */
	countGroup(groupId: string | null) {
		const rows = this.#groups.find((group) => group.id === groupId)?.rows ?? [];

		return {
			ownedCount: rows.filter((row) => this.#isOwned(row)).length,
			tickableCount: rows.filter((row) => !row.isHeading).length,
		};
	}

	/** /shelf's groups cut to the bottles on the shelf, in its order; a group left with none drops out. */
	get ownedGroups() {
		return this.#groups
			.map((group) => ({
				...group,
				rows: group.rows.filter((row) => this.#isOwned(row)),
			}))
			.filter((group) => group.rows.length > 0);
	}

	add(ingredientId: string): void {
		this.#shelf.add(ingredientId);
		this.#saveIngredient(ingredientId);
	}

	remove(ingredientId: string): void {
		this.#shelf.delete(ingredientId);
		this.#saveIngredient(ingredientId);
	}

	toggle(ingredientId: string): void {
		if (!this.#shelf.delete(ingredientId)) this.#shelf.add(ingredientId);

		this.#saveIngredient(ingredientId);
	}

	/** Ticks the query's first tickable, unticked row; false for a blank query or when none is left. */
	tickFirstMatch(query: string): boolean {
		if (query.trim() === '') return false;

		const row = this.filterGroups(query)
			.flatMap((group) => group.rows)
			.find((candidate) => !candidate.isHeading && !this.#shelf.has(candidate.id));

		if (!row) return false;

		this.#shelf.add(row.id);
		this.#saveIngredient(row.id);

		return true;
	}

	/** The bar held this visit, saved or not, as a file. */
	exportBar(): File {
		return writeBarFile(
			this.#shelf,
			this.#ratings,
			this.#ownCocktails.map(pickOwnCocktail),
			Date.now(),
		);
	}

	/**
	 * Replaces the bar with the file's and saves it as a tick does; false, the bar
	 * left as it was, for a file that is not a Backbar bar. Needs the catalogue loaded.
	 */
	async importBar(file: Blob): Promise<boolean> {
		const bar = await file.text().then(readBarFile, (error: unknown) => {
			logWarning('Failed to read the bar file', error);

			return undefined;
		});

		if (bar === undefined) return false;

		const { shelf, ratings, ownCocktails } = this.#replaceBar(
			bar.shelf,
			bar.ratings,
			bar.cocktails,
		);

		if (this.#canSave) {
			barRepository
				.$importBar(shelf, ratings, ownCocktails.map(pickOwnCocktail))
				.catch((error: unknown) => this.#onStorageError('Failed to save the imported bar', error));
		}

		return true;
	}
}

export function setShelfStore(reportStorageError: ReportStorageError): ShelfStore {
	return setContext<ShelfStore>(CONTEXT_KEY, new ShelfStore(reportStorageError));
}

export function getShelfStore(): ShelfStore {
	return getContext<ShelfStore>(CONTEXT_KEY);
}
