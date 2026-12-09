/** 32 random hex digits. Not `crypto.randomUUID`: it exists only in secure contexts, and the app is also opened over plain http on a LAN. */
export function createId(): string {
	return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
		byte.toString(16).padStart(2, '0'),
	).join('');
}
