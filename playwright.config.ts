import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverTimeout = 60 * 1000;
const testTimeout = 60 * 1000;
// Playwright's 5 s ran out while pages were still loading under parallel workers.
const expectTimeout = 10 * 1000;
// Absolute: Playwright resolves `outputDir` against this file's directory but
// a reporter's `outputFolder` against the test root, so a relative path wrote
// the report twice — once at the root, once under `src/`.
const outputDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'test-result/e2e');

export default defineConfig({
	webServer: {
		command: 'npm run build && npm run preview',
		// The photo tests need them; a build has none unless asked (docs/deployment.md).
		env: {
			WITH_PHOTOS: '1',
		},
		port: 4173,
		timeout: serverTimeout,
	},
	timeout: testTimeout,
	expect: {
		timeout: expectTimeout,
	},
	outputDir: `${outputDir}/asset`,
	testMatch: '**/*.e2e.{ts,js}',
	// Other agents' worktrees live under `.claude/worktrees/`, and their copies of
	// this suite matched `testMatch` and ran against THIS tree's build — stale
	// expectations, duplicated failures.
	testIgnore: '**/.claude/**',
	fullyParallel: true,
	forbidOnly: Boolean(process.env.CI),
	retries: process.env.CI ? 2 : 0,
	// Six left a 16 GB machine with the editor open short of memory, and pages stalled past the expect timeout.
	workers: process.env.CI ? 1 : 4,
	reporter: [
		['list'],
		[
			'html',
			{
				outputFolder: `${outputDir}/report`,
			},
		],
	],
	use: {
		// No suite but offline-app.e2e.ts pays for a worker install, and `page.route` mocks keep seeing requests.
		serviceWorkers: 'block',
		// Without a GPU the animated scenery drops a page to ~10 fps, and every click waits on frames.
		contextOptions: {
			reducedMotion: 'reduce',
		},
		// Recording for every test costs wall clock under parallel workers. On a
		// retry the artefacts are still there, which covers CI (`retries: 2`);
		// locally, re-run the failing file with `--trace on`.
		trace: 'on-first-retry',
		video: 'on-first-retry',
	},
	projects: [
		{
			name: 'chromium',
			use: {
				...devices['Desktop Chrome'],
			},
		},
	],
});
