/* Keeping the screen on while the caller needs it: a browser lets go of the
   lock whenever the page is hidden, may refuse it (a low battery), or has none to
   give (a plain-http address), and none of that may break the page or leave the
   screen on for good. In the `client` project for a real document. */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { consoleSink, setLogSink } from '#lib/logger.ts';
import { keepScreenOn } from '#lib/presentation/utils/wake-lock.ts';

class FakeLock extends EventTarget {
	released = false;

	release = vi.fn(async () => {
		this.released = true;
		this.dispatchEvent(new Event('release'));
	});
}

const request = vi.fn<(type?: string) => Promise<FakeLock>>();
const logSink = vi.fn();

function setWakeLock(value: unknown) {
	Object.defineProperty(navigator, 'wakeLock', {
		configurable: true,
		value,
	});
}

function setVisibility(state: DocumentVisibilityState) {
	Object.defineProperty(document, 'visibilityState', {
		configurable: true,
		value: state,
	});

	document.dispatchEvent(new Event('visibilitychange'));
}

/** Lets the request and what follows it settle. */
function settle() {
	return new Promise((resolve) => setTimeout(resolve, 0));
}

beforeEach(() => {
	request.mockReset().mockImplementation(async () => new FakeLock());
	logSink.mockReset();
	setLogSink(logSink);

	setWakeLock({
		request,
	});
});

afterEach(() => {
	// Own properties over the prototype's, so deleting them brings the real ones back.
	Reflect.deleteProperty(navigator, 'wakeLock');
	Reflect.deleteProperty(document, 'visibilityState');
	setLogSink(consoleSink);
});

async function getLock(index: number) {
	return (await request.mock.results[index].value) as FakeLock;
}

describe('keepScreenOn', () => {
	it('holds a screen lock until stopped', async () => {
		const stop = keepScreenOn();
		await settle();

		expect(request).toHaveBeenCalledExactlyOnceWith('screen');
		const lock = await getLock(0);
		expect(lock.released).toBe(false);

		stop();
		await settle();

		expect(lock.released).toBe(true);
	});

	it('asks again when the page comes back into view', async () => {
		const stop = keepScreenOn();
		await settle();

		// What the browser does when the user switches to another app.
		await (await getLock(0)).release();
		setVisibility('hidden');
		await settle();
		setVisibility('visible');
		await settle();

		expect(request).toHaveBeenCalledTimes(2);

		stop();
		await settle();

		expect((await getLock(1)).released).toBe(true);
	});

	it('once stopped, does not ask again', async () => {
		const stop = keepScreenOn();
		await settle();
		stop();
		setVisibility('hidden');
		setVisibility('visible');
		await settle();

		expect(request).toHaveBeenCalledOnce();
	});

	it('stopped before the lock arrives, lets it go when it does', async () => {
		const lock = new FakeLock();
		const { promise, resolve } = Promise.withResolvers<FakeLock>();
		request.mockReturnValue(promise);

		const stop = keepScreenOn();
		stop();
		resolve(lock);
		await settle();

		expect(lock.released).toBe(true);
	});

	it('refused the lock, logs it and carries on', async () => {
		request.mockRejectedValue(new DOMException('Low battery', 'NotAllowedError'));

		const stop = keepScreenOn();
		await settle();

		expect(logSink).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({
				level: 'warn',
			}),
		);

		expect(stop).not.toThrow();
	});

	it('in a browser without screen locks, does nothing', async () => {
		setWakeLock(undefined);

		const stop = keepScreenOn();
		await settle();

		expect(stop).not.toThrow();
		// Not a failure: every visit over plain http would log one.
		expect(logSink).not.toHaveBeenCalled();
	});
});
