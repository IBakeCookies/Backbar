import { expect, type Page } from '@playwright/test';

/** The one notice a browser that refuses storage raises, for the shelf and ratings alike. */
export const STORAGE_NOTICE =
	"This browser can't save your shelf or ratings, so changes are lost on reload.";

/** Every IndexedDB open throws, as in a browser that blocks site data. */
export async function refuseStorage(page: Page) {
	await page.addInitScript(() => {
		IDBFactory.prototype.open = () => {
			throw new DOMException('Storage is blocked', 'SecurityError');
		};
	});
}

/** What another tab does once Backbar has been updated: its newer build raises the database's version. */
export function upgradeDatabase(page: Page) {
	return page.evaluate(
		() =>
			new Promise<void>((resolve, reject) => {
				const request = indexedDB.open('backbar', 99);

				request.onerror = () => reject(request.error);

				request.onsuccess = () => {
					request.result.close();
					resolve();
				};
			}),
	);
}

/** What an object store has saved. A test reloads faster than any person, so it waits on this or races the write. */
function readSaved(page: Page, storeName: string, read: 'getAll' | 'getAllKeys') {
	return page.evaluate(
		([name, method]) =>
			new Promise<unknown[]>((resolve, reject) => {
				const request = indexedDB.open('backbar');

				request.onerror = () => reject(request.error);

				request.onsuccess = () => {
					const records = request.result.transaction(name).objectStore(name)[method]();

					records.onsuccess = () => {
						request.result.close();
						resolve(records.result);
					};
				};
			}),
		[storeName, read] as const,
	);
}

function readSavedKeys(page: Page, storeName: string) {
	return readSaved(page, storeName, 'getAllKeys');
}

/** The ids of the ingredients on the saved shelf. */
export function readSavedShelf(page: Page) {
	return readSavedKeys(page, 'shelf');
}

/** The ids of the cocktails with a saved rating. */
export function readSavedRatings(page: Page) {
	return readSavedKeys(page, 'rating');
}

/** The ids of the cocktails the user added and has not deleted. */
export function readSavedOwnCocktails(page: Page) {
	return readSavedKeys(page, 'own-cocktail');
}

/** The saved own cocktails' names: a poll on the key alone passes before an edit lands. */
export async function readSavedOwnCocktailNames(page: Page) {
	const records = (await readSaved(page, 'own-cocktail', 'getAll')) as {
		name: string;
	}[];

	return records.map((record) => record.name);
}

/** The saved notes with their text: a poll on the key alone passes before an edit lands. */
export function readSavedNotes(page: Page) {
	return readSaved(page, 'note', 'getAll');
}

/** The saved party picks with their servings: a poll on the key alone passes before a servings change lands. */
export function readSavedParty(page: Page) {
	return readSaved(page, 'party', 'getAll') as Promise<
		{
			cocktailId: string;
			servings: number;
		}[]
	>;
}

/** The saved "I made it" entries, one per press. */
export function readSavedMadeLog(page: Page) {
	return readSaved(page, 'made', 'getAll') as Promise<
		{
			id: string;
			cocktailId: string;
			madeAt: number;
		}[]
	>;
}

/** The ids of the bottles saved as running low, those that are out included. */
export function readSavedRunningLow(page: Page) {
	return readSavedKeys(page, 'running-low');
}

/** Saves these records; run after `stockShelf`, which creates the database. The next page load reads them. */
async function saveRecords(page: Page, storeName: string, records: unknown[]) {
	await page.evaluate(
		([name, saved]) =>
			new Promise<void>((resolve, reject) => {
				const request = indexedDB.open('backbar');

				request.onerror = () => reject(request.error);

				request.onsuccess = () => {
					const transaction = request.result.transaction(name, 'readwrite');

					for (const record of saved) transaction.objectStore(name).put(record);

					transaction.onerror = () => reject(transaction.error);

					transaction.oncomplete = () => {
						request.result.close();
						resolve();
					};
				};
			}),
		[storeName, records] as const,
	);
}

/** Saves these ratings, as pressing Like or Dislike would; run after `stockShelf`. */
export async function stockRatings(page: Page, ratings: Record<string, 'like' | 'dislike'>) {
	await saveRecords(
		page,
		'rating',
		Object.entries(ratings).map(([cocktailId, rating]) => ({
			cocktailId,
			rating,
		})),
	);
}

/** Saves these cocktails as made, each at its time, as pressing I made it then would; run after `stockShelf`. */
export async function stockMadeLog(page: Page, log: [cocktailId: string, time: string][]) {
	await saveRecords(
		page,
		'made',
		log.map(([cocktailId, time], index) => ({
			id: `stocked-${index}`,
			cocktailId,
			madeAt: Date.parse(time),
		})),
	);
}

/** Saves these ids as the shelf, as ticking them would; the next page load reads them. */
export async function stockShelf(page: Page, ingredientIds: string[]) {
	// The app creates the database on its first read, which is done once /shelf lists bottles.
	await page.goto('/shelf');
	await expect(page.getByRole('checkbox').first()).toBeVisible();

	await page.evaluate(
		(ids) =>
			new Promise<void>((resolve, reject) => {
				const request = indexedDB.open('backbar');

				request.onerror = () => reject(request.error);

				request.onsuccess = () => {
					const transaction = request.result.transaction('shelf', 'readwrite');

					for (const id of ids) transaction.objectStore('shelf').put(id, id);

					transaction.onerror = () => reject(transaction.error);

					transaction.oncomplete = () => {
						request.result.close();
						resolve();
					};
				};
			}),
		ingredientIds,
	);
}
