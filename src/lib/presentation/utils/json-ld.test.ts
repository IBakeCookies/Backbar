import { describe, expect, it } from 'vitest';
import { createJsonLdScript } from '#lib/presentation/utils/json-ld.ts';

describe('createJsonLdScript', () => {
	it('keeps a closing script tag in a value from closing the element', () => {
		const tag = createJsonLdScript({
			name: '</script><script>alert(1)</script>',
		});

		expect(tag.match(/<\/script>/g)).toHaveLength(1);
	});
});
