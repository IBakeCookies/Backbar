import type { RequestHandler } from './$types';
import { json } from '@sveltejs/kit';
import { getLocale } from '#lib/paraglide/runtime.js';
import { getLocalePath } from '#lib/presentation/utils/locale-path.ts';

// `/de/manifest.webmanifest` reaches this route through the reroute, with the locale set from the URL.
export const GET: RequestHandler = () =>
	json(
		{
			name: 'Backbar',
			short_name: 'Backbar',
			display: 'standalone',
			// The URL outranks the cookie: an install opens in the language it was made in.
			start_url: getLocalePath(getLocale(), '/'),
			icons: [
				{
					src: '/icon-192.png',
					sizes: '192x192',
					type: 'image/png',
					purpose: 'any maskable',
				},
				{
					src: '/icon-512.png',
					sizes: '512x512',
					type: 'image/png',
					purpose: 'any maskable',
				},
			],
		},
		{
			headers: {
				'content-type': 'application/manifest+json',
			},
		},
	);
