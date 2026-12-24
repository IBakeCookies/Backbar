// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		interface PageState {
			/** The page load, by its `performance.timeOrigin`, that opened a cocktail's mixing view here. */
			mixingLoad?: number;
			/** The lists of /cocktails opened with Show all here, by key. */
			expandedLists?: Record<string, boolean>;
		}
		// interface Platform {}
	}

	/** Vite `define` in vite.config.ts: true on the dev server or with `WITH_PHOTOS` set. */
	const __WITH_PHOTOS__: boolean;
}

export {};
