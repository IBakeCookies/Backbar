import type { Bar } from '#lib/data/type/bar.ts';
import type { Catalogue, Cocktail } from '#lib/data/type/catalogue.ts';
import type { MadeEntry } from '#lib/data/type/made-entry.ts';
import type { OwnCocktail } from '#lib/data/type/own-cocktail.ts';
import type { Rating } from '#lib/data/type/rating.ts';
import type { GivenBar } from '#lib/business/model/bar.ts';
import type { AddressParams } from '#lib/business/model/cocktail-address.ts';
import type { CocktailListMatch } from '#lib/business/model/cocktail-list.ts';
import { getContext, onMount, setContext } from 'svelte';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { logError, logWarning } from '#lib/logger.ts';
import * as barRepository from '#lib/data/repository/bar-repository.ts';
import * as catalogueRepository from '#lib/data/repository/catalogue-repository.ts';
import * as exportedBarRepository from '#lib/data/repository/exported-bar-repository.ts';
import * as madeRepository from '#lib/data/repository/made-repository.ts';
import * as noteRepository from '#lib/data/repository/note-repository.ts';
import * as ownCocktailRepository from '#lib/data/repository/own-cocktail-repository.ts';
import * as partyRepository from '#lib/data/repository/party-repository.ts';
import * as ratingRepository from '#lib/data/repository/rating-repository.ts';
import * as runningLowRepository from '#lib/data/repository/running-low-repository.ts';
import * as shelfRepository from '#lib/data/repository/shelf-repository.ts';
import { createId } from '#lib/business/utils/id.ts';
import {
	compareCocktailsByName,
	listRequiredIngredientIds,
} from '#lib/business/model/cocktail-filter.ts';
import { getTastes, isTasteTag } from '#lib/business/model/cocktail-taste.ts';
import { getGlassShape } from '#lib/business/model/glass-shape.ts';
import { getLiquidColor } from '#lib/business/model/liquid-color.ts';
import {
	listCocktailBuckets,
	listFilteredBuckets,
	NO_FILTER,
	searchCocktails,
	suggestCocktails,
	type ListFilter,
} from '#lib/business/model/cocktail-list.ts';
import { resolveBar } from '#lib/business/model/bar.ts';
import { countBarChanges } from '#lib/business/model/bar-change.ts';
import { readBarFile, writeBarFile } from '#lib/business/model/bar-file.ts';
import { readCocktailAddress, writeCocktailAddress } from '#lib/business/model/cocktail-address.ts';
import { rankBusiestBottles } from '#lib/business/model/busiest-bottle.ts';
import { IBA_COCKTAIL_COUNT, IBA_GROUPS } from '#lib/business/model/iba-cocktail.ts';
import { suggestIngredients } from '#lib/business/model/ingredient-suggestion.ts';
import { listNotMadeInAWhile, rankMostMade, tallyMadeLog } from '#lib/business/model/made-log.ts';
import {
	isTickable,
	listBottleStandIns,
	listNamedIds,
	matchCocktails,
	matchRecipe,
} from '#lib/business/model/matching.ts';
import {
	isOwnCocktailRecord,
	listRecipeWords,
	pickOwnCocktail,
	resolveOwnCocktails,
} from '#lib/business/model/own-cocktail.ts';
import { planParty } from '#lib/business/model/party.ts';
import {
	hasSharedShelf,
	readSharedShelf,
	writeSharedShelf,
} from '#lib/business/model/shared-bar.ts';
import { listSimilarCocktails } from '#lib/business/model/similar-cocktail.ts';
import { STARTER_BOTTLE_IDS } from '#lib/business/model/starter-bar.ts';
import {
	buildShelfTree,
	filterShelfGroups,
	listShelfGroups,
} from '#lib/business/model/shelf-tree.ts';
import { getPreferredStrength, rankTags } from '#lib/business/model/taste-profile.ts';
import { listUnlocks, rankUnlocks } from '#lib/business/model/unlock-ranking.ts';

const CONTEXT_KEY = Symbol();

type LoadedCatalogue = Pick<Catalogue, 'ingredients' | 'cocktails'>;

// Changes it takes before the nav reminds the user to export the bar.
const EXPORT_REMINDER_MINIMUM = 3;

/** Raises the notice that the bar is not being saved. */
type ReportStorageError = () => void;

/**
 * The catalogue with the cocktails the user added, the bottles ticked on it, the
 * cocktails rated, the notes on them, the party list, the made log, the bottles running low and the bar last exported. Reads in the browser only:
 * there is no IndexedDB during SSR, so the server paints the loading state. On a shared bar's link it holds that link's bottles instead, and reads none of the stored bar.
 *
 * Until `isLoaded` there is no catalogue: its lists are empty and no id is found, so nothing may be rated, picked, logged, added, shared, exported or imported before it.
 */
export class ShelfStore {
	#reportStorageError: ReportStorageError;
	readonly #sharedHash: string;
	#hasReportedStorageError = false;
	// After a failed read nothing is saved, as the notice tells the user: changes are lost on reload.
	#canSave = true;
	#isSharedBar = $state(false);
	#pendingWriteCount = $state(0);
	#isBuildStale = $state(false);

	#loadedCatalogue = $state.raw<LoadedCatalogue>({
		ingredients: [],
		cocktails: [],
	});
	#ownCocktails = $state.raw<Cocktail[]>([]);
	readonly #shelf = new SvelteSet<string>();
	readonly #ratings = new SvelteMap<string, Rating>();
	readonly #notes = new SvelteMap<string, string>();
	// Servings by cocktail id.
	readonly #party = new SvelteMap<string, number>();
	#madeLog = $state.raw<MadeEntry[]>([]);
	// A bottle marked and since taken off the shelf stays: it is out, and still one to buy.
	readonly #runningLow = new SvelteSet<string>();
	// What the bar's changes are counted from: the bar last exported or imported, read on load.
	#exportedBar = $state.raw<Bar>(this.#copyBar());
	#isLoaded = $state(false);
	#hasLoadFailed = $state(false);

	// Own cocktails join the catalogue, so every list, Buy next, Similar and the stats see them.
	#catalogue = $derived({
		ingredients: this.#loadedCatalogue.ingredients,
		cocktails: [...this.#loadedCatalogue.cocktails, ...this.#ownCocktails],
	});

	#ingredientById = $derived(
		new SvelteMap(
			this.#loadedCatalogue.ingredients.map((ingredient) => [ingredient.id, ingredient]),
		),
	);

	#recipeWords = $derived(listRecipeWords(this.#loadedCatalogue.cocktails));

	#dislikedIds = $derived(
		new SvelteSet(
			[...this.#ratings]
				.filter(([, rating]) => rating === 'dislike')
				.map(([cocktailId]) => cocktailId),
		),
	);

	#groups = $derived(listShelfGroups(buildShelfTree(this.#catalogue)));

	#nameById = $derived(
		new SvelteMap(
			this.#catalogue.ingredients.map((ingredient) => [ingredient.id, ingredient.name]),
		),
	);

	#cocktailById = $derived(
		new SvelteMap(this.#catalogue.cocktails.map((cocktail) => [cocktail.id, cocktail])),
	);

	#buckets = $derived(listCocktailBuckets(this.#catalogue, this.#shelf));

	#missingCountById = $derived(
		new SvelteMap(
			matchCocktails(this.#catalogue, this.#shelf).map((match) => [
				match.cocktailId,
				match.missing.length,
			]),
		),
	);

	#unlockRanking = $derived(rankUnlocks(this.#catalogue, this.#shelf, this.#dislikedIds));

	#madeTally = $derived(tallyMadeLog(this.#madeLog));

	#partyPlan = $derived(
		planParty(
			[...this.#party]
				.map(([cocktailId, servings]) => ({
					cocktail: this.getCocktail(cocktailId),
					servings,
				}))
				.toSorted((first, second) => compareCocktailsByName(first.cocktail, second.cocktail)),
			{
				ingredients: this.#catalogue.ingredients,
				shelf: this.#shelf,
				runningLowIds: this.#runningLow,
			},
		),
	);

	#stats = $derived.by(() => {
		const liked = this.#listRatedCocktails('like');
		const disliked = this.#listRatedCocktails('dislike');
		const cocktailCount = this.#cocktailById.size;

		return {
			likedCocktails: this.#countMissing(liked),
			dislikedCocktails: disliked,
			likedTags: rankTags(liked),
			dislikedTags: rankTags(disliked),
			preferredStrength: getPreferredStrength(liked),
			busiestBottles: rankBusiestBottles(this.#catalogue, this.#shelf).map((bottle) => ({
				...bottle,
				name: this.getName(bottle.ingredientId),
			})),
			// Ready or not.
			mostMade: rankMostMade(this.#madeLog).map(({ cocktailId, count }) => ({
				cocktail: this.getCocktail(cocktailId),
				count,
				isDisliked: this.#dislikedIds.has(cocktailId),
			})),
			ibaCounts: this.ibaCounts,
			readyCount: this.readyCount,
			readyShare: this.readyCount / cocktailCount,
			// A disliked one included.
			cocktailCount,
			bottleCount: this.bottleCount,
		};
	});

	#changeCount = $derived(countBarChanges(this.#exportedBar, this.#copyBar()));

	/** `sharedHash` is the page's address hash: one that names a shelf makes the page a visit to that shared bar. */
	constructor(reportStorageError: ReportStorageError, sharedHash = '') {
		this.#reportStorageError = reportStorageError;
		this.#sharedHash = sharedHash;

		onMount(() => {
			this.#load().catch((error: unknown) => {
				logError('Failed to load the catalogue', error);
				this.#hasLoadFailed = true;
			});
		});
	}

	async #load() {
		const catalogue = await catalogueRepository.$readCatalogue({
			withPhotos: __WITH_PHOTOS__,
		});

		const sharedShelf = readSharedShelf(
			this.#sharedHash,
			new SvelteSet(catalogue.ingredients.map((ingredient) => ingredient.id)),
		);

		// A visit holds the link's bottles alone, reads and saves nothing, and so has nothing to warn of.
		if (sharedShelf !== undefined) {
			this.#canSave = false;
			this.#isSharedBar = true;
			this.#loadedCatalogue = catalogue;

			for (const ingredientId of sharedShelf) this.#shelf.add(ingredientId);

			this.#isLoaded = true;

			return;
		}

		// Storage refused: the visit starts with no ticks, ratings, own cocktails, notes, picks, log or marks, and all still work.
		const [shelf, ratings, ownCocktails, notes, party, madeLog, runningLow, storedExportedBar] =
			await Promise.all([
				shelfRepository
					.$readShelf()
					.catch((error: unknown) => this.#onReadError('Failed to read the shelf', error)),
				ratingRepository
					.$readRatings()
					.catch((error: unknown) => this.#onReadError('Failed to read the ratings', error)),
				ownCocktailRepository
					.$readOwnCocktails()
					.catch((error: unknown) => this.#onReadError('Failed to read the own cocktails', error)),
				noteRepository
					.$readNotes()
					.catch((error: unknown) => this.#onReadError('Failed to read the notes', error)),
				partyRepository
					.$readParty()
					.catch((error: unknown) => this.#onReadError('Failed to read the party list', error)),
				madeRepository
					.$readMadeLog()
					.catch((error: unknown) => this.#onReadError('Failed to read the made log', error)),
				runningLowRepository
					.$readRunningLow()
					.catch((error: unknown) =>
						this.#onReadError('Failed to read the running-low marks', error),
					),
				exportedBarRepository
					.$readExportedBar()
					.catch((error: unknown) => this.#onReadError('Failed to read the last export', error)),
			]);

		this.#loadedCatalogue = catalogue;

		this.#replaceBar({
			shelf,
			ratings,
			ownCocktails,
			notes,
			party,
			madeLog,
			runningLow,
		});

		// Never exported (no record) or unreadable: resolves to an empty bar.
		const exportedBar = resolveBar(storedExportedBar ?? {}, catalogue);

		this.#exportedBar = {
			...exportedBar,
			ownCocktails: exportedBar.ownCocktails.map(pickOwnCocktail),
		};

		this.#isLoaded = true;
	}

	/** Holds the given bar, stored or imported, kept to what the loaded catalogue has; hands back a copy of what it now holds. */
	#replaceBar(given: GivenBar) {
		const { shelf, ratings, ownCocktails, notes, party, madeLog, runningLow } = resolveBar(
			given,
			this.#loadedCatalogue,
		);

		this.#ownCocktails = ownCocktails;
		this.#madeLog = madeLog;
		this.#shelf.clear();

		for (const ingredientId of shelf) this.#shelf.add(ingredientId);

		this.#ratings.clear();

		for (const [cocktailId, rating] of ratings) this.#ratings.set(cocktailId, rating);

		this.#notes.clear();

		for (const [cocktailId, note] of notes) this.#notes.set(cocktailId, note);

		this.#party.clear();

		for (const [cocktailId, servings] of party) this.#party.set(cocktailId, servings);

		this.#runningLow.clear();

		for (const ingredientId of runningLow) this.#runningLow.add(ingredientId);

		return this.#copyBar();
	}

	/** The bar as a file holds it, kept apart from the changes that follow. */
	#copyBar() {
		return {
			shelf: [...this.#shelf],
			ratings: new SvelteMap(this.#ratings),
			ownCocktails: this.#ownCocktails.map(pickOwnCocktail),
			notes: new SvelteMap(this.#notes),
			party: new SvelteMap(this.#party),
			madeLog: this.#madeLog,
			runningLow: [...this.#runningLow],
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

	/** Takes the write as a function, so a closed gate starts none. */
	#runWrite(failureMessage: string, write: () => Promise<unknown>) {
		if (!this.#canSave) return;

		this.#pendingWriteCount += 1;

		write()
			.then(() => (this.#isBuildStale = barRepository.$readIsReloadDue()))
			.catch((error: unknown) => this.#onStorageError(failureMessage, error))
			.finally(() => (this.#pendingWriteCount -= 1));
	}

	/** Writes only this ingredient's tick, so another tab's ticks stay as it left them. */
	#saveIngredient(ingredientId: string) {
		this.#runWrite('Failed to save the shelf', () =>
			this.#shelf.has(ingredientId)
				? shelfRepository.$updateShelfIngredient(ingredientId)
				: shelfRepository.$deleteShelfIngredient(ingredientId),
		);
	}

	/** Writes only this ingredient's mark, so another tab's marks stay as it left them. */
	#saveRunningLow(ingredientId: string) {
		this.#runWrite('Failed to save the running-low mark', () =>
			this.#runningLow.has(ingredientId)
				? runningLowRepository.$updateRunningLowIngredient(ingredientId)
				: runningLowRepository.$deleteRunningLowIngredient(ingredientId),
		);
	}

	/** Writes only this cocktail's rating, so another tab's ratings stay as it left them. */
	#saveRating(cocktailId: string) {
		this.#runWrite('Failed to save the rating', () => {
			const rating = this.#ratings.get(cocktailId);

			return rating === undefined
				? ratingRepository.$deleteRating(cocktailId)
				: ratingRepository.$updateRating(cocktailId, rating);
		});
	}

	/** Writes only this cocktail's note, so another tab's notes stay as it left them. */
	#saveNote(cocktailId: string) {
		this.#runWrite('Failed to save the note', () => {
			const note = this.#notes.get(cocktailId);

			return note === undefined
				? noteRepository.$deleteNote(cocktailId)
				: noteRepository.$updateNote(cocktailId, note);
		});
	}

	/** Writes only this cocktail's pick, so another tab's picks stay as it left them. */
	#savePartyPick(cocktailId: string) {
		this.#runWrite('Failed to save the party list', () => {
			const servings = this.#party.get(cocktailId);

			return servings === undefined
				? partyRepository.$deletePartyPick(cocktailId)
				: partyRepository.$updatePartyPick(cocktailId, servings);
		});
	}

	/** Whether another tab's newer build has taken over the database, and every save this one was asked for has landed in it: a reload now brings the newer build and loses nothing. Never after a save that failed, whose change only this page holds. */
	get isReloadDue() {
		return this.#isBuildStale && this.#pendingWriteCount === 0 && !this.#hasReportedStorageError;
	}

	get isLoaded() {
		return this.#isLoaded;
	}

	/** Without the catalogue the page stays on its skeleton until a reload. */
	get hasLoadFailed() {
		return this.#hasLoadFailed;
	}

	/** A visit to a shared bar's link, which saves nothing. */
	get isSharedBar() {
		return this.#isSharedBar;
	}

	/** The things in the bar that differ from the bar last exported or imported, once there are enough to remind of; 0 before, and on a shared bar. */
	get exportReminderCount() {
		return !this.#isSharedBar && this.#changeCount >= EXPORT_REMINDER_MINIMUM
			? this.#changeCount
			: 0;
	}

	/** Whether the hash is a shared bar's link other than the one this page opened with, so its bar is not on screen. */
	isOtherSharedBar(hash: string): boolean {
		return hash !== this.#sharedHash && hasSharedShelf(hash);
	}

	/** The hash of a link that shares the bar's bottles. */
	writeSharedShelf() {
		return writeSharedShelf(this.#shelf);
	}

	/** The bottles ticked on /shelf: one that lost its box, as no recipe uses it any more, stays saved but uncounted. */
	get bottleCount() {
		return this.ownedGroups.flatMap((group) => group.rows).length;
	}

	get starterBottleIds() {
		return STARTER_BOTTLE_IDS;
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
		return listFilteredBuckets(this.#catalogue, this.#shelf, filter);
	}

	/** What Surprise me draws from among the ready matches: those not disliked, or every one when none is left. */
	listSurpriseMatches(readyMatches: readonly CocktailListMatch[]) {
		const notDisliked = readyMatches.filter((match) => !this.#dislikedIds.has(match.cocktailId));

		return notDisliked.length > 0 ? notDisliked : readyMatches;
	}

	search(query: string, filter?: ListFilter) {
		return searchCocktails(this.#catalogue, this.#shelf, query, filter);
	}

	/** /cocktails' search and filter from its address; an ingredient the catalogue lacks does not count. */
	readCocktailAddress(searchParams: AddressParams) {
		return readCocktailAddress(searchParams, new SvelteSet(this.#nameById.keys()));
	}

	writeCocktailAddress(query: string, filter: ListFilter) {
		return writeCocktailAddress(query, filter);
	}

	/** What an ingredient picker offers for the typed text, past the ids it already holds. */
	suggestIngredients(query: string, chosenIds: readonly string[]) {
		return suggestIngredients(this.#catalogue, query, chosenIds);
	}

	/** What the party page's picker offers for the typed text, past the cocktails already on the list. */
	suggestCocktails(query: string) {
		return suggestCocktails(this.#catalogue, this.#shelf, query, new SvelteSet(this.#party.keys()));
	}

	has(ingredientId: string): boolean {
		return this.#shelf.has(ingredientId);
	}

	isRunningLow(ingredientId: string): boolean {
		return this.#runningLow.has(ingredientId);
	}

	/** What to buy: the bottles marked as running low, one that is out (no longer on the shelf) included. */
	get runningLowIds() {
		return [...this.#runningLow];
	}

	/** Ids come from this catalogue, so every one has a name. */
	getName(ingredientId: string) {
		return this.#nameById.get(ingredientId)!;
	}

	/** Ids come from this catalogue, so every one has a cocktail. */
	getCocktail(cocktailId: string) {
		return this.#cocktailById.get(cocktailId)!;
	}

	/** A cocktail with its tastes, the tags that name no taste, and what fills each of its lines; undefined for an id the catalogue lacks. */
	matchCocktail(cocktailId: string) {
		const cocktail = this.#cocktailById.get(cocktailId);

		if (cocktail === undefined) return undefined;

		return {
			cocktail,
			tastes: getTastes(cocktail.lines, this.#ingredientById),
			tags: cocktail.tags.filter((tag) => !isTasteTag(tag.en)),
			...matchRecipe(this.#catalogue.ingredients, cocktail.lines, this.#shelf),
		};
	}

	/** What a cocktail's card says of it: the ingredients of its required lines, in recipe order, its tastes, the glass drawn in place of its photo with its liquid's colour, its rating, and whether it is on the party list. */
	summarizeCocktail(cocktailId: string) {
		const cocktail = this.getCocktail(cocktailId);
		const { lines, glass } = cocktail;
		const readRating = () => this.getRating(cocktailId);
		const readIsOnParty = () => this.hasPartyPick(cocktailId);

		// The last two are getters, so that one like or pick does not work out every card on the page again.
		return {
			cocktail,
			ingredientIds: listRequiredIngredientIds(lines),
			tastes: getTastes(lines, this.#ingredientById),
			glassShape: getGlassShape(glass),
			liquidColor: getLiquidColor(lines),
			get rating() {
				return readRating();
			},
			get isOnParty() {
				return readIsOnParty();
			},
		};
	}

	/** A bottle with the cocktails that use it, what buying it makes ready and its stand-ins; undefined for an id the catalogue lacks. */
	matchIngredient(ingredientId: string) {
		const ingredient = this.#ingredientById.get(ingredientId);

		if (ingredient === undefined) return undefined;

		const { ingredients, cocktails } = this.#catalogue;
		const namedIds = listNamedIds(cocktails);

		const filter: ListFilter = {
			...NO_FILTER,
			withIds: [ingredientId],
		};

		const isTickableBottle = isTickable(ingredients, namedIds, ingredientId);
		const isOnShelf = this.#shelf.has(ingredientId);
		const [{ readyIds }] = listUnlocks(this.#catalogue, this.#shelf, [ingredientId]);

		return {
			ingredient,
			matches: searchCocktails(this.#catalogue, this.#shelf, '', filter),
			// /cocktails under the same filter, so See all lists these matches.
			search: writeCocktailAddress('', filter),
			isOwned: this.isOwned({
				id: ingredientId,
				isHeading: !isTickableBottle,
			}),
			canBuy: isTickableBottle && !isOnShelf,
			readyIds,
			...listBottleStandIns(ingredients, namedIds, ingredientId),
		};
	}

	/** Each cocktail beside its missing count as its card counts it. */
	#countMissing(cocktails: readonly Cocktail[]) {
		return cocktails.map((cocktail) => ({
			cocktail,
			missingCount: this.#missingCountById.get(cocktail.id)!,
		}));
	}

	/** The cocktails most like a found one, each beside its missing count. */
	listSimilarCocktails(cocktailId: string) {
		return listSimilarCocktails(this.#catalogue, cocktailId, this.#dislikedIds).map(
			({ cocktailId: similarId, score, sharedIds }) => ({
				cocktail: this.getCocktail(similarId),
				missingCount: this.#missingCountById.get(similarId)!,
				score,
				sharedIds,
			}),
		);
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

	/** The own cocktail as saved, what its editor starts from; undefined for any other id. */
	getOwnCocktail(cocktailId: string): OwnCocktail | undefined {
		const cocktail = this.#ownCocktails.find((ownCocktail) => ownCocktail.id === cocktailId);

		if (cocktail === undefined) return undefined;

		return pickOwnCocktail(cocktail);
	}

	/** Whether `addOwnCocktail` or `updateOwnCocktail` would keep the cocktail as entered: the check every read makes. */
	canAddOwnCocktail(entered: Omit<OwnCocktail, 'id'>): boolean {
		return isOwnCocktailRecord(
			{
				id: '',
				...entered,
			},
			this.#ingredientById,
		);
	}

	/** Adds the cocktail as entered and hands back its new id. */
	addOwnCocktail(entered: Omit<OwnCocktail, 'id'>): string {
		const ownCocktail = {
			id: createId(),
			...entered,
		};

		this.#ownCocktails = [
			...this.#ownCocktails,
			...resolveOwnCocktails([ownCocktail], this.#ingredientById),
		];

		this.#runWrite('Failed to save the cocktail', () =>
			ownCocktailRepository.$updateOwnCocktail(ownCocktail),
		);

		return ownCocktail.id;
	}

	/** Replaces an own cocktail in place with the one entered; its id stays, and its rating and note with it. */
	updateOwnCocktail(cocktailId: string, entered: Omit<OwnCocktail, 'id'>): void {
		const ownCocktail = {
			id: cocktailId,
			...entered,
		};

		this.#ownCocktails = this.#ownCocktails.flatMap((cocktail) =>
			cocktail.id === cocktailId
				? resolveOwnCocktails([ownCocktail], this.#ingredientById)
				: cocktail,
		);

		this.#runWrite('Failed to save the cocktail', () =>
			ownCocktailRepository.$updateOwnCocktail(ownCocktail),
		);
	}

	/** Deletes an own cocktail and its rating, note, pick and log with it. */
	deleteOwnCocktail(cocktailId: string): void {
		this.#ownCocktails = this.#ownCocktails.filter((cocktail) => cocktail.id !== cocktailId);
		this.#ratings.delete(cocktailId);
		this.#saveRating(cocktailId);
		this.#notes.delete(cocktailId);
		this.#saveNote(cocktailId);
		this.#party.delete(cocktailId);
		this.#savePartyPick(cocktailId);

		for (const entry of this.#madeLog.filter((made) => made.cocktailId === cocktailId)) {
			this.unmarkMade(entry.id);
		}

		this.#runWrite('Failed to delete the cocktail', () =>
			ownCocktailRepository.$deleteOwnCocktail(cocktailId),
		);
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

	/** Your likes and dislikes, Your taste and Your bar in numbers. */
	get stats() {
		return this.#stats;
	}

	/** Rates the cocktail, replacing its other rating; the rating it already has is taken back. */
	toggleRating(cocktailId: string, rating: Rating): void {
		if (this.#ratings.get(cocktailId) === rating) this.#ratings.delete(cocktailId);
		else this.#ratings.set(cocktailId, rating);

		this.#saveRating(cocktailId);
	}

	/** Undefined for a cocktail without a note. */
	getNote(cocktailId: string) {
		return this.#notes.get(cocktailId);
	}

	/** Keeps the note as typed; an empty one deletes the cocktail's note. */
	setNote(cocktailId: string, note: string): void {
		if (note === '') this.#notes.delete(cocktailId);
		else this.#notes.set(cocktailId, note);

		this.#saveNote(cocktailId);
	}

	hasPartyPick(cocktailId: string): boolean {
		return this.#party.has(cocktailId);
	}

	/** What the party list takes, its picks in name order; a disliked cocktail stays on it. */
	get partyPlan() {
		return this.#partyPlan;
	}

	/** Ready now without the cocktails on the party list, in its order. */
	get partySuggestions() {
		return this.readyMatches.filter((match) => !this.#party.has(match.cocktailId));
	}

	/** Puts the cocktail on the party list at one serving. */
	addPartyPick(cocktailId: string): void {
		this.#party.set(cocktailId, 1);
		this.#savePartyPick(cocktailId);
	}

	togglePartyPick(cocktailId: string): void {
		if (this.#party.has(cocktailId)) this.removePartyPick(cocktailId);
		else this.addPartyPick(cocktailId);
	}

	removePartyPick(cocktailId: string): void {
		this.#party.delete(cocktailId);
		this.#savePartyPick(cocktailId);
	}

	setPartyServings(cocktailId: string, servings: number): void {
		this.#party.set(cocktailId, servings);
		this.#savePartyPick(cocktailId);
	}

	/** How many times the cocktail was made and when last; undefined for one never made. */
	getMade(cocktailId: string) {
		return this.#madeTally.get(cocktailId);
	}

	/** Logs the cocktail as made now and hands back the entry's id, which `unmarkMade` takes back. */
	markMade(cocktailId: string): string {
		const entry = {
			id: createId(),
			cocktailId,
			madeAt: Date.now(),
		};

		this.#madeLog = [...this.#madeLog, entry];

		this.#runWrite('Failed to save the made log', () => madeRepository.$createMadeEntry(entry));

		return entry.id;
	}

	unmarkMade(entryId: string): void {
		this.#madeLog = this.#madeLog.filter((entry) => entry.id !== entryId);

		this.#runWrite('Failed to save the made log', () => madeRepository.$deleteMadeEntry(entryId));
	}

	/** Takes back the cocktail's latest press, if it has one. */
	unmarkLastMade(cocktailId: string): void {
		const last = this.#madeLog
			.filter((entry) => entry.cocktailId === cocktailId)
			.toSorted((first, second) => first.madeAt - second.madeAt)
			.at(-1);

		if (last) this.unmarkMade(last.id);
	}

	#countMade(cocktailIds: readonly string[]) {
		return cocktailIds.filter((cocktailId) => this.#madeTally.has(cocktailId)).length;
	}

	/** The cocktails on IBA's official list: those made, those with a recipe, those without one, and all of them. */
	get ibaCounts() {
		const cocktailIds = IBA_GROUPS.flatMap((group) => group.cocktailIds);

		return {
			madeCount: this.#countMade(cocktailIds),
			recipeCount: cocktailIds.length,
			missingRecipeCount: IBA_COCKTAIL_COUNT - cocktailIds.length,
			listCount: IBA_COCKTAIL_COUNT,
		};
	}

	/** IBA's groups, each named as its tag, its cocktails in name order with what each lacks and when it was last made. */
	get ibaGroups() {
		if (!this.#isLoaded) return [];

		const tags = this.#catalogue.cocktails.flatMap((cocktail) => cocktail.tags);

		return IBA_GROUPS.map(({ tagName, cocktailIds }) => ({
			// iba-cocktail.test.ts fails when upstream drops the tag or a cocktail.
			name: tags.find((tag) => tag.en === tagName)!,
			madeCount: this.#countMade(cocktailIds),
			rows: this.#countMissing(
				cocktailIds
					.map((cocktailId) => this.getCocktail(cocktailId))
					.toSorted(compareCocktailsByName),
			).map((counted) => ({
				...counted,
				lastMadeAt: this.getMade(counted.cocktail.id)?.lastMadeAt,
			})),
		}));
	}

	/** The ready cocktails not made in a while, made longest ago first, each with when. */
	get notMadeInAWhile() {
		const readyIds = new SvelteSet(this.#buckets.ready.map((match) => match.cocktailId));

		return listNotMadeInAWhile(this.#madeLog, readyIds, Date.now()).map(
			({ cocktailId, lastMadeAt }) => ({
				cocktail: this.getCocktail(cocktailId),
				lastMadeAt,
			}),
		);
	}

	/** A heading row is never owned: it has no tick. */
	isOwned(row: { id: string; isHeading: boolean }): boolean {
		return !row.isHeading && this.#shelf.has(row.id);
	}

	/** Owned of tickable rows, over the whole group whatever the filter shows. */
	countGroup(groupId: string | null) {
		const rows = this.#groups.find((group) => group.id === groupId)?.rows ?? [];

		return {
			ownedCount: rows.filter((row) => this.isOwned(row)).length,
			tickableCount: rows.filter((row) => !row.isHeading).length,
		};
	}

	/** /shelf's groups cut to the bottles on the shelf, in its order; a group left with none drops out. */
	get ownedGroups() {
		return this.#groups
			.map((group) => ({
				...group,
				rows: group.rows.filter((row) => this.isOwned(row)),
			}))
			.filter((group) => group.rows.length > 0);
	}

	/** Puts the bottle's tick and its running-low mark as given: what an Undo needs. */
	setBottle(ingredientId: string, isOnShelf: boolean, isRunningLow: boolean): void {
		if (isOnShelf) this.#shelf.add(ingredientId);
		else this.#shelf.delete(ingredientId);

		this.#saveIngredient(ingredientId);

		if (isRunningLow) this.#runningLow.add(ingredientId);
		else this.#runningLow.delete(ingredientId);

		this.#saveRunningLow(ingredientId);
	}

	/** Puts the bottle on the shelf as a new one, so not running low. */
	add(ingredientId: string): void {
		this.setBottle(ingredientId, true, false);
	}

	/** Leaves its running-low mark, which now says the bottle is out. */
	remove(ingredientId: string): void {
		this.#shelf.delete(ingredientId);
		this.#saveIngredient(ingredientId);
	}

	toggle(ingredientId: string): void {
		if (this.#shelf.has(ingredientId)) this.remove(ingredientId);
		else this.add(ingredientId);
	}

	toggleRunningLow(ingredientId: string): void {
		if (!this.#runningLow.delete(ingredientId)) this.#runningLow.add(ingredientId);

		this.#saveRunningLow(ingredientId);
	}

	/** The query's first tickable, unticked row, which Enter ticks; none for a blank query or when none is left. */
	findFirstMatch(query: string): string | undefined {
		if (query.trim() === '') return undefined;

		return this.filterGroups(query)
			.flatMap((group) => group.rows)
			.find((row) => !row.isHeading && !this.#shelf.has(row.id))?.id;
	}

	/** Ticks `findFirstMatch`'s row; false when there is none. */
	tickFirstMatch(query: string): boolean {
		const ingredientId = this.findFirstMatch(query);

		if (ingredientId === undefined) return false;

		this.add(ingredientId);

		return true;
	}

	/** The bar held this visit, saved or not, as a file; from now on its changes are counted from it. */
	exportBar(): File {
		const bar = this.#copyBar();

		this.#exportedBar = bar;

		this.#runWrite('Failed to save the last export', () =>
			exportedBarRepository.$updateExportedBar(bar),
		);

		return writeBarFile(bar, Date.now());
	}

	/**
	 * Replaces the bar with the file's and saves it as a tick does, counting its
	 * changes from it as from an export; false, the bar left as it was, for a file
	 * that is not a Backbar bar.
	 */
	async importBar(file: Blob): Promise<boolean> {
		const bar = await file.text().then(readBarFile, (error: unknown) => {
			logWarning('Failed to read the bar file', error);

			return undefined;
		});

		if (bar === undefined) return false;

		const imported = this.#replaceBar(bar);

		this.#exportedBar = imported;

		this.#runWrite('Failed to save the imported bar', () => barRepository.$importBar(imported));

		return true;
	}
}

export function setShelfStore(
	reportStorageError: ReportStorageError,
	sharedHash: string,
): ShelfStore {
	return setContext<ShelfStore>(CONTEXT_KEY, new ShelfStore(reportStorageError, sharedHash));
}

export function getShelfStore(): ShelfStore {
	return getContext<ShelfStore>(CONTEXT_KEY);
}
