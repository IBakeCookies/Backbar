// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}

	/** Vite `define` in vite.config.ts: true on the dev server or with `WITH_PHOTOS` set. */
	const __WITH_PHOTOS__: boolean;
}

export {};
