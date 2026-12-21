/** Opens the browser's share sheet for the link where it has one, else copies the link and calls `onCopy`. */
export async function shareLink(url: string, onCopy: () => void) {
	const data = {
		url,
	};

	if (navigator.canShare?.(data)) {
		// Dismissing the sheet rejects with an AbortError: the user's choice, not a failure.
		await navigator.share(data).catch((error: unknown) => {
			if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
		});

		return;
	}

	await navigator.clipboard.writeText(url);
	onCopy();
}
