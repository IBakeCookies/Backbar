<script lang="ts">
	import { PUBLIC_SITE_URL } from '$app/env/public';
	import { page } from '$app/state';
	import * as m from '#lib/paraglide/messages.js';
	import { deLocalizeUrl, locales, type Locale } from '#lib/paraglide/runtime.js';
	import { createJsonLdScript } from '#lib/presentation/utils/json-ld.ts';
	import { LINK_PREVIEW } from '#lib/presentation/utils/link-preview.ts';
	import { activeLocale } from '#lib/presentation/utils/locale.svelte.ts';
	import { getAlternateAddresses } from '#lib/presentation/utils/locale-path.ts';
	import { getSiteOrigin } from '#lib/presentation/utils/site-origin.ts';

	interface Props {
		title: string;
		description: string;
		jsonLd?: Record<string, unknown>;
	}

	let { title, description, jsonLd }: Props = $props();

	// en → en_US, de → de_DE: the likeliest region, so a new locale needs no entry here.
	function getOgLocale(locale: Locale) {
		const { language, region } = new Intl.Locale(locale).maximize();

		return `${language}_${region}`;
	}

	const origin = $derived(getSiteOrigin(PUBLIC_SITE_URL, page.url.origin));
	const basePath = $derived(deLocalizeUrl(page.url).pathname);

	// Every locale is indexable, so each page names its own address canonical
	// and every sibling an alternate; without the pair they compete as duplicates.
	const alternates = $derived(getAlternateAddresses(origin, basePath));

	const canonical = $derived(alternates[activeLocale.value]);
	const ogImage = $derived(origin + LINK_PREVIEW.path);
	const jsonLdTag = $derived(jsonLd && createJsonLdScript(jsonLd));
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={canonical} />
	{#each Object.entries(alternates) as [hreflang, href] (hreflang)}
		<link rel="alternate" {hreflang} {href} />
	{/each}

	<meta property="og:type" content="website" />
	<meta property="og:site_name" content={m.app_name()} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonical} />
	<meta property="og:locale" content={getOgLocale(activeLocale.value)} />
	{#each locales.filter((locale) => locale !== activeLocale.value) as locale (locale)}
		<meta property="og:locale:alternate" content={getOgLocale(locale)} />
	{/each}
	<meta property="og:image" content={ogImage} />
	<meta property="og:image:width" content={String(LINK_PREVIEW.width)} />
	<meta property="og:image:height" content={String(LINK_PREVIEW.height)} />
	<meta property="og:image:alt" content={m.seo_image_alt()} />

	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={ogImage} />
	<meta name="twitter:image:alt" content={m.seo_image_alt()} />

	{#if jsonLdTag}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- own message strings, JSON-encoded with "<" escaped -->
		{@html jsonLdTag}
	{/if}
</svelte:head>
