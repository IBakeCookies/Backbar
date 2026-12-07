<script lang="ts">
	import type { Strength } from '#lib/business/model/cocktail-filter.ts';
	import type { CocktailListMatch, ListFilter } from '#lib/business/model/cocktail-list.ts';
	import type { Cocktail } from '#lib/business/type/catalogue.ts';
	import { resolve } from '$app/paths';
	import ArrowRightLeft from '@lucide/svelte/icons/arrow-right-left';
	import GlassWater from '@lucide/svelte/icons/glass-water';
	import ListFilterIcon from '@lucide/svelte/icons/list-filter';
	import Plus from '@lucide/svelte/icons/plus';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import CocktailPhoto from '#lib/presentation/component/cocktail-photo.svelte';
	import ShelfHeader from '#lib/presentation/component/shelf-header.svelte';
	import { Button } from '#lib/presentation/component/ui/button/index.ts';
	import { formatAbv } from '#lib/presentation/utils/amount.ts';
	import { cn } from '#lib/presentation/utils/index.ts';
	import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';
	import { addIngredientToShelf } from '#lib/presentation/utils/quick-add.ts';

	type FilterSection = 'withIds' | 'withoutIds';

	// Total, so a new strength fails to compile until it has a label; key order is the radios' order.
	const STRENGTH_LABEL: Record<Strength, () => string> = {
		'non-alcoholic': m.cocktails_strength_non_alcoholic,
		weak: m.cocktails_strength_weak,
		medium: m.cocktails_strength_medium,
		strong: m.cocktails_strength_strong,
	};

	const STRENGTHS = Object.keys(STRENGTH_LABEL) as Strength[];

	const shelfStore = getShelfStore();

	let query = $state('');
	const expandedLists = $state<Record<string, boolean>>({});

	function createEmptyFilter(): ListFilter {
		return {
			withIds: [],
			withoutIds: [],
			strengths: [],
		};
	}

	let filter = $state(createEmptyFilter());

	const pickerQueries = $state<Record<FilterSection, string>>({
		withIds: '',
		withoutIds: '',
	});

	let isFilterPanelOpen = $state(false);

	const isSearching = $derived(query.trim() !== '');

	const filterCount = $derived(
		filter.withIds.length + filter.withoutIds.length + filter.strengths.length,
	);

	const isFiltering = $derived(filterCount > 0);
	const filteredBuckets = $derived(shelfStore.filterBuckets(filter));

	function formatMeta({ glass, abv }: Cocktail) {
		return [glass && localizeName(glass), abv !== null && formatAbv(abv)]
			.filter(Boolean)
			.join(' · ');
	}

	// A double-clicked Add chip is gone by the second click, which then lands on a card.
	function onCardLinkClick(event: MouseEvent) {
		if (event.detail > 1) event.preventDefault();
	}

	function addFilterIngredient(section: FilterSection, ingredientId: string) {
		filter[section] = [...filter[section], ingredientId];
		pickerQueries[section] = '';
	}

	function removeFilterIngredient(section: FilterSection, ingredientId: string) {
		filter[section] = filter[section].filter((id) => id !== ingredientId);
	}

	function clearFilters() {
		filter = createEmptyFilter();
	}

	function onPickerKeydown(
		event: KeyboardEvent,
		section: FilterSection,
		firstId: string | undefined,
	) {
		if (event.key === 'Enter' && firstId !== undefined) addFilterIngredient(section, firstId);
	}
</script>

<svelte:head><title>{m.nav_cocktails()} — {m.app_name()}</title></svelte:head>

{#snippet cards(matches: CocktailListMatch[], withBadge: boolean)}
	<div class="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-grid-md">
		{#each matches as match (match.cocktailId)}
			{@const cocktail = shelfStore.getCocktail(match.cocktailId)}
			<!-- The name's link stretches over the whole card; the chips sit above it. -->
			<article
				class="relative flex min-w-0 card-shell gap-box-sm rounded-xl p-box-sm transition-colors hover:bg-surface-card-hover"
			>
				<CocktailPhoto
					photo={cocktail.photo}
					iconClass="size-8"
					class="size-18 shrink-0 rounded-lg"
				/>
				<div class="flex min-w-0 flex-1 flex-col gap-text-sm">
					<div class="flex items-start justify-between gap-text-sm">
						<div class="min-w-0">
							<h3 class="leading-snug font-semibold text-ty-primary">
								<a
									href={localizeHref(
										resolve('/(app)/cocktail/[id]', {
											id: cocktail.id,
										}),
									)}
									onclick={onCardLinkClick}
									class="after:absolute after:inset-0 hover:underline">{cocktail.name}</a
								>
							</h3>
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
									onclick={() => addIngredientToShelf(shelfStore, ingredientId)}
									class="relative inline-flex min-h-11 items-center gap-text-3xs rounded-lg border border-warning-tint bg-warning-wash px-text-sm text-sm font-semibold text-warning-strong hover:border-warning-line sm:min-h-8"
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

{#snippet list(
	key: string,
	title: string,
	matches: CocktailListMatch[],
	totalCount: number,
	cap: number,
)}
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
					class="min-w-7 rounded-lg bg-control px-text-xs py-text-3xs text-center text-sm whitespace-nowrap tabular-nums backdrop-blur"
				>
					{isFiltering
						? m.cocktails_filtered_count({
								count: matches.length,
								totalCount,
							})
						: matches.length}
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
			<p class="text-sm text-ty-silent">
				{isFiltering ? m.cocktails_filtered_nothing() : m.cocktails_nothing()}
			</p>
		{:else}
			{@render cards(isExpanded ? matches : matches.slice(0, cap), false)}
		{/if}
	</section>
{/snippet}

{#snippet filterChip(label: string, name: string, onRemove: () => void, isWithout = false)}
	<span
		class={cn(
			'inline-flex items-center rounded-lg border pl-text-sm text-sm font-semibold',
			isWithout
				? 'bg-control text-ty-secondary line-through'
				: 'border-brand-tint bg-brand-wash text-brand-strong',
		)}
	>
		<span>{label}</span>
		<button
			type="button"
			aria-label={m.cocktails_filter_remove({
				name,
			})}
			onclick={onRemove}
			class="flex size-11 items-center justify-center rounded-md lg:size-8"
		>
			<X class="size-3.5" aria-hidden="true" />
		</button>
	</span>
{/snippet}

{#snippet picker(section: FilterSection, title: string)}
	{@const inputId = `cocktail-filter-${section}`}
	{@const suggestions = shelfStore.suggestIngredients(pickerQueries[section], filter[section])}
	<div class="flex flex-col gap-text-sm border-t border-line-soft pt-box-sm">
		<h3 class="text-2xs font-bold tracking-wide text-ty-secondary uppercase">{title}</h3>
		{#if filter[section].length > 0}
			<div class="flex flex-wrap gap-text-xs">
				{#each filter[section] as ingredientId (ingredientId)}
					{@const name = localizeName(shelfStore.getName(ingredientId))}
					{@render filterChip(
						name,
						name,
						() => removeFilterIngredient(section, ingredientId),
						section === 'withoutIds',
					)}
				{/each}
			</div>
		{/if}
		<div class="relative">
			<label for={inputId} class="sr-only">
				{m.cocktails_filter_input({
					section: title,
				})}
			</label>
			<input
				id={inputId}
				type="text"
				autocomplete="off"
				placeholder={m.cocktails_filter_add()}
				disabled={!shelfStore.isLoaded}
				bind:value={pickerQueries[section]}
				onkeydown={(event) => onPickerKeydown(event, section, suggestions.at(0)?.id)}
				class="field-input mt-0 min-h-11 border-dashed pl-box-2xl lg:min-h-9"
			/>
			<Plus class="field-icon" aria-hidden="true" />
			{#if suggestions.length > 0}
				<div
					class="absolute inset-x-0 top-full z-30 mt-text-3xs flex flex-col rounded-lg border bg-popover p-text-3xs shadow-card"
				>
					{#each suggestions as suggestion, index (suggestion.id)}
						<!-- The first is what Enter adds. -->
						<button
							type="button"
							onclick={() => addFilterIngredient(section, suggestion.id)}
							class={cn(
								'flex min-h-11 items-center justify-between gap-text-sm rounded-md px-text-sm text-left text-sm text-ty-primary hover:bg-surface-hover lg:min-h-9',
								index === 0 && 'bg-control hover:bg-control-hover',
							)}
						>
							<span>{localizeName(shelfStore.getName(suggestion.id))}</span>
							{#if suggestion.hasVariants}
								<span class="text-xs text-ty-silent">{m.cocktails_filter_variants()}</span>
							{/if}
						</button>
					{/each}
				</div>
			{/if}
		</div>
	</div>
{/snippet}

{#snippet strengthOption(key: string, label: string, isChecked: boolean, strengths: Strength[])}
	{@const inputId = `cocktail-strength-${key}`}
	<label
		for={inputId}
		class="clear-both flex min-h-11 cursor-pointer items-center gap-text-sm text-sm lg:min-h-8"
	>
		<input
			id={inputId}
			type="radio"
			name="strength"
			checked={isChecked}
			disabled={!shelfStore.isLoaded}
			onchange={() => (filter.strengths = strengths)}
			class="size-4 shrink-0 appearance-auto accent-brand"
		/>
		<span>{label}</span>
	</label>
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

	<div class="flex flex-col gap-grid-xl lg:flex-row lg:items-start">
		<aside
			aria-label={m.cocktails_filters()}
			class="z-10 flex card-shell flex-col gap-box-sm rounded-xl p-box-md lg:sticky lg:top-22 lg:w-72 lg:shrink-0"
		>
			<div class="flex items-center justify-between gap-text-sm">
				<h2 class="hidden text-base font-semibold text-ty-primary lg:block">
					{m.cocktails_filters()}
				</h2>
				<!-- Below lg the column folds; the toggle and the folded chips exist only there.
				     No whitespace after the toggle's icon, so its text starts at the label. -->
				<button
					type="button"
					aria-expanded={isFilterPanelOpen}
					disabled={!shelfStore.isLoaded}
					onclick={() => (isFilterPanelOpen = !isFilterPanelOpen)}
					class="flex min-h-11 flex-1 items-center gap-text-sm text-left text-base font-semibold text-ty-primary lg:hidden"
				>
					<ListFilterIcon class="size-4" aria-hidden="true" /><span>{m.cocktails_filters()}</span>
					{#if isFiltering}
						<span
							class="min-w-6 rounded-lg border border-brand-tint bg-brand-wash px-text-xs text-center text-sm text-brand-strong tabular-nums"
						>
							{filterCount}
						</span>
					{/if}
				</button>
				{#if isFiltering}
					<button
						type="button"
						onclick={clearFilters}
						class="min-h-11 rounded-lg px-text-xs text-sm font-semibold text-ty-secondary underline hover:text-ty-primary lg:min-h-9"
					>
						{m.cocktails_clear_filters()}
					</button>
				{/if}
			</div>
			{#if !isFilterPanelOpen && isFiltering}
				<div class="flex flex-wrap gap-text-xs lg:hidden">
					{#each filter.withIds as ingredientId (ingredientId)}
						{@const name = localizeName(shelfStore.getName(ingredientId))}
						{@render filterChip(
							m.cocktails_filter_with_chip({
								name,
							}),
							name,
							() => removeFilterIngredient('withIds', ingredientId),
						)}
					{/each}
					{#each filter.withoutIds as ingredientId (ingredientId)}
						{@const name = localizeName(shelfStore.getName(ingredientId))}
						{@render filterChip(
							m.cocktails_filter_without_chip({
								name,
							}),
							name,
							() => removeFilterIngredient('withoutIds', ingredientId),
						)}
					{/each}
					{#each filter.strengths as strength (strength)}
						{@const label = STRENGTH_LABEL[strength]()}
						{@render filterChip(label, label, () => (filter.strengths = []))}
					{/each}
				</div>
			{/if}
			<div class={cn('flex-col gap-box-sm', isFilterPanelOpen ? 'flex' : 'hidden', 'lg:flex')}>
				{@render picker('withIds', m.cocktails_filter_with())}
				{@render picker('withoutIds', m.cocktails_filter_without())}
				<fieldset class="border-t border-line-soft pt-box-sm">
					<legend
						class="float-left mb-text-xs w-full text-2xs font-bold tracking-wide text-ty-secondary uppercase"
					>
						{m.cocktails_strength()}
					</legend>
					{@render strengthOption(
						'any',
						m.cocktails_strength_any(),
						filter.strengths.length === 0,
						[],
					)}
					{#each STRENGTHS as strength (strength)}
						{@render strengthOption(
							strength,
							STRENGTH_LABEL[strength](),
							filter.strengths.includes(strength),
							[strength],
						)}
					{/each}
				</fieldset>
			</div>
		</aside>

		<div class="flex min-w-0 flex-1 flex-col gap-grid-xl">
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
				{@const results = shelfStore.search(query, filter)}
				<section aria-labelledby="cocktail-results" class="flex flex-col gap-grid-sm">
					<h2 id="cocktail-results" class="text-lg font-semibold tracking-tight text-ty-primary">
						{m.cocktails_results({
							count: results.length,
							query: query.trim(),
						})}
					</h2>
					{#if results.length === 0}
						<p class="text-sm text-ty-silent">
							{isFiltering
								? m.cocktails_filtered_nothing()
								: m.cocktails_no_results({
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
				{@render list(
					'ready',
					m.cocktails_ready(),
					filteredBuckets.ready.matches,
					filteredBuckets.ready.totalCount,
					6,
				)}
				{#each filteredBuckets.away as { missingCount, matches, totalCount }, index (missingCount)}
					{@render list(
						`away-${missingCount}`,
						index === filteredBuckets.away.length - 1
							? m.cocktails_away_or_more({
									count: missingCount,
								})
							: m.cocktails_away({
									count: missingCount,
								}),
						matches,
						totalCount,
						3,
					)}
				{/each}
			{/if}
		</div>
	</div>
</div>
