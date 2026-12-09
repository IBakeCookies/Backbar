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

/** The keys an object store has saved. A test reloads faster than any person, so it waits on this or races the write. */
function readSavedKeys(page: Page, storeName: string) {
	return page.evaluate(
		(name) =>
			new Promise<IDBValidKey[]>((resolve, reject) => {
				const request = indexedDB.open('backbar');

				request.onerror = () => reject(request.error);

				request.onsuccess = () => {
					const keys = request.result.transaction(name).objectStore(name).getAllKeys();

					keys.onsuccess = () => {
						request.result.close();
						resolve(keys.result);
					};
				};
			}),
		storeName,
	);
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

/** Saves these ratings, as pressing Like or Dislike would; run after `stockShelf`, which creates the database. */
export async function stockRatings(page: Page, ratings: Record<string, 'like' | 'dislike'>) {
	await page.evaluate(
		(entries) =>
			new Promise<void>((resolve, reject) => {
				const request = indexedDB.open('backbar');

				request.onerror = () => reject(request.error);

				request.onsuccess = () => {
					const transaction = request.result.transaction('rating', 'readwrite');

					for (const [cocktailId, rating] of entries) {
						transaction.objectStore('rating').put({
							cocktailId,
							rating,
						});
					}

					transaction.onerror = () => reject(transaction.error);

					transaction.oncomplete = () => {
						request.result.close();
						resolve();
					};
				};
			}),
		Object.entries(ratings),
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
