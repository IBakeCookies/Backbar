import type { RequestHandler } from './$types';
import { PUBLIC_SITE_URL } from '$app/env/public';
import { buildSitemap } from '#lib/presentation/utils/sitemap.ts';
import { getSiteOrigin } from '#lib/presentation/utils/site-origin.ts';

// Which pages are indexable: docs/deployment.md.
const PATHS = ['/', '/cocktails', '/shelf', '/party', '/iba', '/contact', '/privacy'];

export const GET: RequestHandler = ({ url }) =>
	new Response(buildSitemap(getSiteOrigin(PUBLIC_SITE_URL, url.origin), PATHS), {
		headers: {
			'Content-Type': 'application/xml',
			'Cache-Control': 'public, max-age=3600',
		},
	});

// `<loc>` must be absolute, so a prerender without PUBLIC_SITE_URL would bake
// in `http://sveltekit-prerender` (docs/deployment.md).
export const prerender = Boolean(PUBLIC_SITE_URL);
