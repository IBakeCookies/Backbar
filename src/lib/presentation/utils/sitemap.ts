import { locales } from '#lib/paraglide/runtime.js';
import { getAlternateAddresses } from '#lib/presentation/utils/locale-path.ts';

/** A sitemap of every path in every locale; each entry repeats the full alternate set, itself included, as Google's spec asks. */
export function buildSitemap(origin: string, paths: string[]): string {
	const entries = paths.flatMap((path) => {
		const addresses = getAlternateAddresses(origin, path);

		const alternates = Object.entries(addresses)
			.map(
				([hreflang, href]) =>
					`\t\t<xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}" />`,
			)
			.join('\n');

		return locales.map(
			(locale) => `\t<url>\n\t\t<loc>${addresses[locale]}</loc>\n${alternates}\n\t</url>`,
		);
	});

	return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>
`;
}
