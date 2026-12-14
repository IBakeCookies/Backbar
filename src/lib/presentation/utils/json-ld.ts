// "<" in the payload is escaped so a message string can never close the inline script element.
export const createJsonLdScript = (data: Record<string, unknown>) =>
	`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
