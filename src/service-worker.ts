/* Offline Backbar. Precaches the build, `static/` and a shell of every page
   route in each locale. Build and static files are cache-first; a page is
   always the live one online, and offline its route's shell. */
import { version } from '$app/env';
import { assets, immutable, routes } from '$app/manifest';
import { self } from '$app/service-worker';
import {
	baseLocale,
	deLocalizeUrl,
	extractLocaleFromUrl,
	locales,
	type Locale,
} from '#lib/paraglide/runtime.js';
import { getLocalePath } from '#lib/presentation/utils/locale-path.ts';

const CACHE = `backbar-${version}`;
// Base-relative; the app is served from the domain root (vite.config.ts, `paths`).
const FILES = [...immutable, ...assets].map(({ path }) => `/${path}`);
const isParam = (segment: string) => segment.startsWith('[');

// Segments without route groups, `/cocktail/new` ahead of `/cocktail/[id]` as the router ranks them.
const PAGE_ROUTES = routes
	.filter(({ page }) => page)
	.map(({ id }) => id.split('/').filter((segment) => segment && !segment.startsWith('(')))
	.sort((a, b) => a.filter(isParam).length - b.filter(isParam).length);

// The server renders no page's data (the catalogue and shelf load in the
// browser), so one address per route, any id, hydrates into every address of it.
const getShellPath = (locale: Locale, route: string[]) =>
	getLocalePath(locale, `/${route.map((segment) => (isParam(segment) ? '_' : segment)).join('/')}`);

function findShellPath(url: URL) {
	const segments = deLocalizeUrl(url).pathname.split('/').filter(Boolean);

	const route = PAGE_ROUTES.find(
		(candidate) =>
			candidate.length === segments.length &&
			candidate.every((segment, index) => isParam(segment) || segment === segments[index]),
	);

	return route && getShellPath(extractLocaleFromUrl(url) ?? baseLocale, route);
}

self.addEventListener('install', (event) => {
	const shells = locales.flatMap((locale) =>
		PAGE_ROUTES.map((route) => getShellPath(locale, route)),
	);

	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll([...FILES, ...shells]))
			.then(() => self.skipWaiting()),
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
			)
			.then(() => self.clients.claim()),
	);
});

async function readFile(request: Request, url: URL) {
	return (await caches.match(url.pathname)) ?? fetch(request);
}

async function readPage(request: Request, url: URL) {
	try {
		return await fetch(request);
	} catch (error) {
		const shellPath = findShellPath(url);
		const shell = shellPath && (await caches.match(shellPath));

		if (shell) return shell;

		throw error;
	}
}

self.addEventListener('fetch', (event) => {
	const { request } = event;
	const url = new URL(request.url);

	if (request.method !== 'GET' || url.origin !== self.location.origin) return;

	if (FILES.includes(url.pathname)) event.respondWith(readFile(request, url));
	else if (request.mode === 'navigate') event.respondWith(readPage(request, url));
});
