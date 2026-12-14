import type { RequestHandler } from './$types';
import { PUBLIC_SITE_URL } from '$app/env/public';
import { getSiteOrigin } from '#lib/presentation/utils/site-origin.ts';

export const GET: RequestHandler = ({ url }) =>
	new Response(
		`User-agent: *
Allow: /

Sitemap: ${getSiteOrigin(PUBLIC_SITE_URL, url.origin)}/sitemap.xml
`,
		{
			headers: {
				'Content-Type': 'text/plain',
				'Cache-Control': 'public, max-age=3600',
			},
		},
	);

// The `Sitemap:` line must be absolute, so a prerender without PUBLIC_SITE_URL
// would bake in `http://sveltekit-prerender` (docs/deployment.md).
export const prerender = Boolean(PUBLIC_SITE_URL);
