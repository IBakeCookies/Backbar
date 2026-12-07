<script lang="ts">
	import type { CocktailListMatch } from '#lib/business/model/cocktail-list.ts';
	import type { Cocktail } from '#lib/business/type/catalogue.ts';
	import { resolve } from '$app/paths';
	import ArrowRightLeft from '@lucide/svelte/icons/arrow-right-left';
	import GlassWater from '@lucide/svelte/icons/glass-water';
	import Plus from '@lucide/svelte/icons/plus';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import { SvelteSet } from 'svelte/reactivity';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import ShelfHeader from '#lib/presentation/component/shelf-header.svelte';
	import { Button } from '#lib/presentation/component/ui/button/index.ts';
	import { cn } from '#lib/presentation/utils/index.ts';
	import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';
	import { showUndoToast } from '#lib/presentation/utils/toast.ts';

	const shelfStore = getShelfStore();

	let query = $state('');
	const expandedLists = $state<Record<string, boolean>>({});
	const failedPhotoUrls = new SvelteSet<string>();

	const isSearching = $derived(query.trim() !== '');

	function formatMeta({ glass, abv }: Cocktail) {
		return [
			glass && localizeName(glass),
			abv !== null &&
				m.cocktails_abv({
					abv: Math.round(abv),
				}),
		]
			.filter(Boolean)
			.join(' · ');
	}

	function onAddClick(ingredientId: string) {
		shelfStore.add(ingredientId);

		showUndoToast(
			m.cocktails_added({
				name: localizeName(shelfStore.getName(ingredientId)),
			}),
			m.common_undo(),
			// Never a toggle: the toast outlives the page, and the bottle may be unticked by then.
			() => shelfStore.remove(ingredientId),
		);
	}
</script>

<svelte:head><title>{m.nav_cocktails()} — {m.app_name()}</title></svelte:head>

{#snippet cards(matches: CocktailListMatch[], withBadge: boolean)}
	<div class="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-grid-md">
		{#each matches as match (match.cocktailId)}
			{@const cocktail = shelfStore.getCocktail(match.cocktailId)}
			{@const photo = cocktail.photo}
			<article class="flex min-w-0 card-shell gap-box-sm rounded-xl p-box-sm">
				<div
					aria-hidden="true"
					class="flex size-18 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-inset text-ty-ghost"
				>
					{#if photo === null || failedPhotoUrls.has(photo.url)}
						<GlassWater class="size-8" />
					{:else}
						<img
							src={photo.url}
							alt=""
							loading="lazy"
							onerror={() => failedPhotoUrls.add(photo.url)}
							class="size-full object-cover"
						/>
					{/if}
				</div>
				<div class="flex min-w-0 flex-1 flex-col gap-text-sm">
					<div class="flex items-start justify-between gap-text-sm">
						<div class="min-w-0">
							<h3 class="leading-snug font-semibold text-ty-primary">{cocktail.name}</h3>
							<p class="mt-text-3xs text-xs text-ty-silent">{formatMeta(cocktail)}</p>
						</div>
						{#if withBadge}
							<span
								class={cn(
									'shrink-0 rounded-md border px-text-xs py-text-3xs text-xs font-semibold whitespace-nowrap',
									match.missing.length === 0
										? 'border-success-tint bg-success-wash text-success-strong'
										: 'border-warning-tint bg-warning-wash text-warning-strong',
								)}
							>
								{match.missing.length === 0
									? m.cocktails_ready_badge()
									: m.cocktails_missing_badge({
											count: match.missing.length,
										})}
							</span>
						{/if}
					</div>
					{#if match.missing.length > 0}
						<div class="flex flex-wrap items-center gap-text-xs">
							<span class="text-2xs font-bold tracking-wide uppercase">{m.cocktails_missing()}</span
							>
							{#each match.missing as ingredientId (ingredientId)}
								{@const name = localizeName(shelfStore.getName(ingredientId))}
								<button
									type="button"
									aria-label={m.cocktails_add({
										name,
									})}
									onclick={() => onAddClick(ingredientId)}
									class="inline-flex min-h-11 items-center gap-text-3xs rounded-lg border border-warning-tint bg-warning-wash px-text-sm text-sm font-semibold text-warning-strong hover:border-warning-line sm:min-h-8"
								>
									<Plus class="size-3" aria-hidden="true" />
									<span>{name}</span>
								</button>
							{/each}
						</div>
					{/if}
					{#if match.standIns.length > 0}
						<ul class="flex flex-col gap-text-3xs">
							{#each match.standIns as standIn (`${standIn.ingredientId} ${standIn.filledBy}`)}
								{@const ingredient = localizeName(shelfStore.getName(standIn.ingredientId))}
								{@const bottle = localizeName(shelfStore.getName(standIn.filledBy))}
								<li class="flex items-center gap-text-xs text-xs text-ty-silent">
									<ArrowRightLeft class="size-3 shrink-0" aria-hidden="true" />
									<span>
										{standIn.via === 'make'
											? m.cocktails_from({
													ingredient,
													bottle,
												})
											: m.cocktails_instead({
													bottle,
													ingredient,
												})}
									</span>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			</article>
		{/each}
	</div>
{/snippet}

{#snippet list(key: string, title: string, matches: CocktailListMatch[], cap: number)}
	{@const isExpanded = Boolean(expandedLists[key])}
	{@const headingId = `cocktail-list-${key}`}
	<section aria-labelledby={headingId} class="flex flex-col gap-grid-sm">
		<div class="flex min-h-11 items-center justify-between gap-grid-sm">
			<h2
				id={headingId}
				class="flex items-center gap-text-sm text-lg font-semibold tracking-tight text-ty-primary"
			>
				<span>{title}</span>
				<span
					class="min-w-7 rounded-lg bg-control px-text-xs py-text-3xs text-center text-sm tabular-nums backdrop-blur"
				>
					{matches.length}
				</span>
			</h2>
			{#if matches.length > cap}
				<Button
					variant="outline"
					class="h-11 px-box-sm"
					onclick={() => (expandedLists[key] = !isExpanded)}
				>
					{isExpanded
						? m.cocktails_show_fewer()
						: m.cocktails_show_all({
								count: matches.length,
							})}
				</Button>
			{/if}
		</div>
		{#if matches.length === 0}
			<p class="text-sm text-ty-silent">{m.cocktails_nothing()}</p>
		{:else}
			{@render cards(isExpanded ? matches : matches.slice(0, cap), false)}
		{/if}
	</section>
{/snippet}

<div class="flex flex-col gap-grid-xl">
	<div class="flex flex-wrap items-end justify-between gap-x-grid-xl gap-y-grid-md">
		<ShelfHeader
			class="min-w-0 flex-[1_1_20rem]"
			isLoaded={shelfStore.isLoaded}
			bottleCount={shelfStore.bottleCount}
			readyCount={shelfStore.readyCount}
			oneAwayCount={shelfStore.oneAwayCount}
		/>

		<div class="relative max-w-md flex-[1_1_18rem]">
			<label for="cocktail-search" class="sr-only">{m.cocktails_search()}</label>
			<input
				id="cocktail-search"
				type="search"
				autocomplete="off"
				placeholder={m.cocktails_search()}
				disabled={!shelfStore.isLoaded}
				bind:value={query}
				class="field-input mt-0 min-h-11 pr-box-2xl pl-box-2xl backdrop-blur [&::-webkit-search-cancel-button]:appearance-none"
			/>
			<Search class="field-icon" aria-hidden="true" />
			{#if query}
				<button
					type="button"
					aria-label={m.cocktails_clear_search()}
					onclick={() => (query = '')}
					class="absolute top-0 right-0 flex size-11 items-center justify-center rounded-lg text-ty-secondary hover:text-ty-primary"
				>
					<X class="size-4" aria-hidden="true" />
				</button>
			{/if}
		</div>
	</div>

	{#if !shelfStore.isLoaded}
		<div aria-hidden="true" class="flex flex-col gap-grid-sm">
			<span class="skeleton-block h-6 w-40"></span>
			<div class="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-grid-md">
				{#each [1, 2, 3] as card (card)}
					<div class="flex card-shell gap-box-sm rounded-xl p-box-sm">
						<span class="skeleton-block size-18 shrink-0"></span>
						<div class="flex flex-1 flex-col gap-text-sm">
							<span class="skeleton-block h-4 w-32"></span>
							<span class="skeleton-block h-3 w-20"></span>
						</div>
					</div>
				{/each}
			</div>
		</div>
	{:else if isSearching}
		{@const results = shelfStore.search(query)}
		<section aria-labelledby="cocktail-results" class="flex flex-col gap-grid-sm">
			<h2 id="cocktail-results" class="text-lg font-semibold tracking-tight text-ty-primary">
				{m.cocktails_results({
					count: results.length,
					query: query.trim(),
				})}
			</h2>
			{#if results.length === 0}
				<p class="text-sm text-ty-silent">
					{m.cocktails_no_results({
						query: query.trim(),
					})}
				</p>
			{:else}
				{@render cards(results, true)}
			{/if}
		</section>
	{:else if shelfStore.bottleCount === 0}
		<div class="flex card-shell flex-col items-start gap-text-sm p-box-lg sm:p-box-2xl">
			<div
				aria-hidden="true"
				class="flex size-14 items-center justify-center rounded-xl bg-surface-inset text-brand"
			>
				<GlassWater class="size-7" />
			</div>
			<h2 class="text-xl font-semibold text-ty-primary">{m.cocktails_empty_title()}</h2>
			<p class="max-w-prose leading-relaxed">{m.cocktails_empty_body()}</p>
			<Button href={localizeHref(resolve('shelf'))} class="mt-text-2xs h-11 px-box-md">
				<Plus aria-hidden="true" />
				{m.cocktails_stock()}
			</Button>
		</div>
	{:else}
		{@render list('ready', m.cocktails_ready(), shelfStore.buckets.ready, 6)}
		{#each Object.entries(shelfStore.buckets.away) as [missingCount, matches] (missingCount)}
			{@render list(
				`away-${missingCount}`,
				m.cocktails_away({
					count: Number(missingCount),
				}),
				matches,
				3,
			)}
		{/each}
	{/if}
</div>
