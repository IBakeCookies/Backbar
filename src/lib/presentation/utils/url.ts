/** The address up to its hash, which is left out. */
export function withoutHash(url: string): string {
	return url.split('#', 1)[0];
}
