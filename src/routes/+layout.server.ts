import type { LayoutServerLoad } from './$types';
import { VERCEL } from '$app/env/private';
import {
	readOrMintScenerySeed,
	readRequestAppearance,
	type AppearanceSnapshot,
} from '#lib/business/appearance.ts';

export const load: LayoutServerLoad = async (event) => {
	const appearance = readRequestAppearance(event.cookies);

	return {
		// Shaped as an AppearanceSnapshot so the root layout can hand it straight
		// to the theme store, next to the store's client-cookie snapshot.
		appearance: {
			// undefined (unknown or absent) lets the client fall back to its defaults
			theme: appearance.theme,
			// undefined (no cookie yet): the store resolves against
			// prefers-reduced-motion and stamps neither motion class
			sceneryPaused: appearance.sceneryPaused,
			// minted once per visitor, then stable (the reroll button rewrites it)
			scenerySeed: readOrMintScenerySeed(event.cookies),
		} satisfies AppearanceSnapshot,
		isVercel: Boolean(VERCEL),
	};
};
