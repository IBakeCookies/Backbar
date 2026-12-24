<script lang="ts">
	import type { LayoutProps } from './$types';
	import type { RouteId } from '$app/types';
	import '#lib/presentation/style/app.css';
	import { browser, dev } from '$app/env';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { injectSpeedInsights } from '@vercel/speed-insights/sveltekit-next';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { readClientAppearance } from '#lib/business/appearance.ts';
	import { setShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import { setThemeStore } from '#lib/business/store/theme-store.svelte.ts';
	import { ignoreRepeatedClick } from '#lib/presentation/utils/double-click.ts';
	import { activeLocale } from '#lib/presentation/utils/locale.svelte.ts';
	import { sceneryStyle } from '#lib/presentation/utils/scenery-seed.ts';
	import { dataSceneryStyle, nowInTimeZone } from '#lib/presentation/utils/scenery-time.ts';
	import { showToast } from '#lib/presentation/utils/toast.ts';
	import {
		injectVercelAnalytics,
		removeHashFromEvent,
	} from '#lib/presentation/utils/vercel-analytics.ts';

	// In milliseconds: longer than between two keystrokes, each of which saves a note.
	const STALE_BUILD_RELOAD_DELAY = 1000;
	// Their draft is saved nowhere until Save, which opens another page.
	const FORM_ROUTE_IDS: (RouteId | null)[] = ['/(app)/cocktail/new', '/(app)/cocktail/[id]/edit'];

	let { children, data }: LayoutProps = $props();

	// Outside the {#key} below: a language switch recreates that subtree, and a
	// store owned by it would reset to the load-time cookie snapshot.
	// svelte-ignore state_referenced_locally
	const themeStore = setThemeStore(data.appearance, readClientAppearance());

	// Outside the {#key} too, so a language switch does not re-read storage. The
	// hash is read once, so a shared bar's visit outlives client navigation; SSR has none.
	const shelfStore = setShelfStore(
		() => showToast.warning(m.toast_storage_error()),
		browser ? location.hash : '',
	);

	// A shared bar's link opened in a tab already on Home, or gone Back to, loads no page by itself.
	$effect(() => {
		if (shelfStore.isOtherSharedBar(page.url.hash)) location.reload();
	});

	// Each save starts the wait again. On a form it waits for the page Save opens: a reload before
	// that comes back to the empty form.
	$effect(() => {
		if (!shelfStore.isReloadDue || FORM_ROUTE_IDS.includes(page.route.id)) return;

		const id = setTimeout(() => location.reload(), STALE_BUILD_RELOAD_DELAY);

		return () => clearTimeout(id);
	});

	// The /_vercel/* scripts 404 anywhere but Vercel (e2e preview), and in dev
	// both inject a remote `script.debug.js` that measures nothing locally.
	// svelte-ignore state_referenced_locally
	if (!dev && data.isVercel) {
		$effect(injectVercelAnalytics());

		injectSpeedInsights({
			beforeSend: removeHashFromEvent,
		});
	}

	// Hydration never re-patches the SSR'd style attribute, so the mount below
	// re-derives from the client's real clock; a change after that does update it.
	let sceneryNow = $state(nowInTimeZone());

	onMount(() => {
		sceneryNow = nowInTimeZone();
		const id = setInterval(() => (sceneryNow = nowInTimeZone()), 60_000);

		return () => clearInterval(id);
	});

	// Two deriveds, not one expression in the style attribute: that re-runs the
	// whole seeded var table and both its SVG generators on every minute tick.
	const seedStyle = $derived(sceneryStyle(themeStore.scenerySeed));
	const clockStyle = $derived(dataSceneryStyle(sceneryNow));

	// A language switch is a client-side goto(), so the SSR'd <html lang> would
	// otherwise keep claiming the language the page was loaded in.
	$effect(() => {
		document.documentElement.lang = activeLocale.value;
	});
</script>

<svelte:window onclickcapture={ignoreRepeatedClick} />

<!-- The active locale, not the load-time one: an install after a language switch opens in the new language -->
<svelte:head>
	<link
		rel="manifest"
		href={localizeHref('/manifest.webmanifest', {
			locale: activeLocale.value,
		})}
	/>
</svelte:head>

<!-- Empty by design: display:none until a theme styles these helpers in
     style/scenery/. -->
<div class="theme-scenery" aria-hidden="true" style="{seedStyle}; {clockStyle}">
	<div class="theme-helper-1"></div>
	<div class="theme-helper-2"></div>
	<div class="theme-helper-3"></div>
	<div class="theme-helper-4"></div>
</div>
<!-- Keyed on the locale so a language switch re-renders the app in place
     (m.*() messages resolve at render time) instead of reloading the page -->
{#key activeLocale.value}
	{@render children()}
{/key}
