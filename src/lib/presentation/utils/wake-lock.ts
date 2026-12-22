import { logWarning } from '#lib/logger.ts';

/** Keeps the screen on until the returned function is called. */
export function keepScreenOn(): () => void {
	// Absent over plain http, whatever the DOM types say.
	if (!navigator.wakeLock) return () => {};

	const controller = new AbortController();
	const { signal } = controller;

	async function requestLock() {
		try {
			const lock = await navigator.wakeLock.request('screen');

			if (signal.aborted) {
				await lock.release();

				return;
			}

			signal.addEventListener('abort', () => lock.release());
		} catch (error) {
			logWarning('The browser refused to keep the screen on', error);
		}
	}

	requestLock();

	// The browser lets go of the lock whenever the page is hidden.
	document.addEventListener(
		'visibilitychange',
		() => {
			if (document.visibilityState === 'visible') requestLock();
		},
		{
			signal,
		},
	);

	return () => controller.abort();
}
