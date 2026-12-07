import { expect, type Page } from '@playwright/test';

/** The ids the shelf has saved. A test reloads faster than any person, so it waits on this or races the write. */
export function readSavedShelf(page: Page) {
	return page.evaluate(
		() =>
			new Promise<IDBValidKey[]>((resolve, reject) => {
				const request = indexedDB.open('backbar');

				request.onerror = () => reject(request.error);

				request.onsuccess = () => {
					const keys = request.result.transaction('shelf').objectStore('shelf').getAllKeys();

					keys.onsuccess = () => {
						request.result.close();
						resolve(keys.result);
					};
				};
			}),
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
