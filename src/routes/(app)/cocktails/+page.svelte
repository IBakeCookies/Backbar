<script lang="ts">
	import type { Strength } from '#lib/business/model/cocktail-filter.ts';
	import type { CocktailListMatch, ListFilter } from '#lib/business/model/cocktail-list.ts';
	import type { Taste } from '#lib/business/model/cocktail-taste.ts';
	import ListFilterIcon from '@lucide/svelte/icons/list-filter';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import { pickRandomItem } from '#lib/business/utils/random.ts';
	import CocktailCard from '#lib/presentation/component/cocktail-card.svelte';
	import CocktailListSkeleton from '#lib/presentation/component/cocktail-list-skeleton.svelte';
	import EmptyShelf from '#lib/presentation/component/empty-shelf.svelte';
	import IngredientPicker from '#lib/presentation/component/ingredient-picker.svelte';
	import SearchBox from '#lib/presentation/component/search-box.svelte';
	import SearchResult from '#lib/presentation/component/search-result.svelte';
	import ShelfHeader from '#lib/presentation/component/shelf-header.svelte';
	import { Button } from '#lib/presentation/component/ui/button/index.ts';
	import { cn } from '#lib/presentation/utils/index.ts';
	import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';
	import { addIngredientToShelf } from '#lib/presentation/utils/quick-add.ts';
	import { STRENGTH_LABEL } from '#lib/presentation/utils/strength-label.ts';

	type FilterSection = 'withIds' | 'withoutIds';

	// Total, so a new taste fails to compile until it has a label; key order is the controls' order.
	const TASTE_LABEL: Record<Taste, () => string> = {
		sour: m.cocktails_taste_sour,
		sweet: m.cocktails_taste_sweet,
		bitter: m.cocktails_taste_bitter,
		dry: m.cocktails_taste_dry,
		fruity: m.cocktails_taste_fruity,
		herbal: m.cocktails_taste_herbal,
		spicy: m.cocktails_taste_spicy,
	};

	const STRENGTHS = Object.keys(STRENGTH_LABEL) as Strength[];
	const TASTES = Object.keys(TASTE_LABEL) as Taste[];

	const shelfStore = getShelfStore();

	// Search and filter follow the address (Back, a link, the nav); a change sets them, then writes it.
	// Ingredients show once the catalogue can check them.
	const address = $derived(shelfStore.readCocktailAddress(page.url.searchParams));
	let query = $derived(address.query);
	const expandedLists = $state<Record<string, boolean>>({});

	function createEmptyFilter(): ListFilter {
		return {
			withIds: [],
			withoutIds: [],
			strengths: [],
			tastes: [],
		};
	}

	let filter = $derived(address.filter);
	let withDisliked = $derived(Boolean(address.withDisliked));

	let isFilterPanelOpen = $state(false);

	const isSearching = $derived(query.trim() !== '');

	const filterCount = $derived(
		Object.values(filter).reduce((count, values) => count + values.length, 0),
	);

	const isFiltering = $derived(filterCount > 0);
	const filteredBuckets = $derived(shelfStore.filterBuckets(filter, withDisliked));

	// Written at once, kit's history state kept: goto writes it after an async hop a reload can beat.
	// goto still runs, replacing, so page.url follows for the language switch.
	function writeAddress() {
		const href = page.url.pathname + shelfStore.writeCocktailAddress(query, filter, withDisliked);
		history.replaceState(history.state, '', href);

		goto(href, {
			replace: true,
			reset: false,
		});
	}

	function setFilter(nextFilter: ListFilter) {
		filter = nextFilter;
		writeAddress();
	}

	function addFilterIngredient(section: FilterSection, ingredientId: string) {
		setFilter({
			...filter,
			[section]: [...filter[section], ingredientId],
		});
	}

	function removeFilterIngredient(section: FilterSection, ingredientId: string) {
		setFilter({
			...filter,
			[section]: filter[section].filter((id) => id !== ingredientId),
		});
	}

	function toggleTaste(taste: Taste) {
		setFilter({
			...filter,
			tastes: [...new Set(filter.tastes).symmetricDifference(new Set([taste]))],
		});
	}

	function clearFilters() {
		setFilter(createEmptyFilter());
	}

	function onQueryChange(value: string) {
		query = value;
		writeAddress();
	}

	function onShowDislikedChange(isChecked: boolean) {
		withDisliked = isChecked;
		writeAddress();
	}

	function openRandomReadyCocktail() {
		const { cocktailId } = pickRandomItem(filteredBuckets.ready.matches);

		goto(
			localizeHref(
				resolve('/(app)/cocktail/[id]', {
					id: cocktailId,
				}),
			),
		);
	}
</script>

<svelte:head><title>{m.nav_cocktails()} — {m.app_name()}</title></svelte:head>

{#snippet cocktailCard(match: CocktailListMatch, withBadge = false)}
	<CocktailCard
		cocktail={shelfStore.getCocktail(match.cocktailId)}
		{match}
		rating={shelfStore.getRating(match.cocktailId)}
		{withBadge}
		getName={(ingredientId) => shelfStore.getName(ingredientId)}
		onAdd={(ingredientId) => addIngredientToShelf(shelfStore, ingredientId)}
	/>
{/snippet}

{#snippet list(
	key: string,
	title: string,
	matches: CocktailListMatch[],
	totalCount: number,
	cap: number,
	withSurprise = false,
)}
	{@const isExpanded = Boolean(expandedLists[key])}
	{@const headingId = `cocktail-list-${key}`}
	<section aria-labelledby={headingId} class="flex flex-col gap-grid-sm">
		<div
			class={cn(
				'flex min-h-11 items-center justify-between gap-grid-sm',
				withSurprise && 'flex-wrap',
			)}
		>
			<h2 id={headingId} class="list-heading">
				<span>{title}</span>
				<span class="count-badge">
					{isFiltering
						? m.cocktails_filtered_count({
								count: matches.length,
								totalCount,
							})
						: matches.length}
				</span>
			</h2>
			<div class="flex gap-text-sm">
				{#if withSurprise && matches.length > 0}
					<Button variant="outline" class="h-11 px-box-sm" onclick={openRandomReadyCocktail}>
						{m.cocktails_surprise_me()}
					</Button>
				{/if}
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
		</div>
		{#if matches.length === 0}
			<p class="text-sm text-ty-silent">
				{isFiltering ? m.cocktails_filtered_nothing() : m.cocktails_nothing()}
			</p>
		{:else}
			<div class="card-grid">
				{#each isExpanded ? matches : matches.slice(0, cap) as match (match.cocktailId)}
					{@render cocktailCard(match)}
				{/each}
			</div>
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
			disabled={!shelfStore.isLoaded}
			onclick={onRemove}
			class="flex size-11 items-center justify-center rounded-md lg:size-8"
		>
			<X class="size-3.5" aria-hidden="true" />
		</button>
	</span>
{/snippet}

{#snippet picker(section: FilterSection, title: string)}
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
		<IngredientPicker
			label={m.cocktails_filter_input({
				section: title,
			})}
			suggest={(pickerQuery) => shelfStore.suggestIngredients(pickerQuery, filter[section])}
			getName={(ingredientId) => localizeName(shelfStore.getName(ingredientId))}
			onPick={(ingredientId) => addFilterIngredient(section, ingredientId)}
			isDisabled={!shelfStore.isLoaded}
		/>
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
			onchange={() =>
				setFilter({
					...filter,
					strengths,
				})}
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

		<div class="flex max-w-md flex-[1_1_18rem] gap-text-sm">
			<SearchBox
				class="min-w-0 flex-1"
				bind:value={() => query, onQueryChange}
				isDisabled={!shelfStore.isLoaded}
			/>
			<Button
				href={localizeHref(resolve('/(app)/cocktail/new'))}
				variant="outline"
				class="h-11 px-box-sm"
			>
				<Plus aria-hidden="true" />
				<span>{m.new_cocktail_title()}</span>
			</Button>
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
						{@render filterChip(label, label, () =>
							setFilter({
								...filter,
								strengths: [],
							}),
						)}
					{/each}
					{#each filter.tastes as taste (taste)}
						{@const label = TASTE_LABEL[taste]()}
						{@render filterChip(label, label, () => toggleTaste(taste))}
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
				<fieldset class="border-t border-line-soft pt-box-sm">
					<legend
						class="float-left mb-text-xs w-full text-2xs font-bold tracking-wide text-ty-secondary uppercase"
					>
						{m.cocktails_taste()}
					</legend>
					<div class="clear-both flex flex-wrap gap-text-xs">
						{#each TASTES as taste (taste)}
							{@const isPressed = filter.tastes.includes(taste)}
							<button
								type="button"
								aria-pressed={isPressed}
								disabled={!shelfStore.isLoaded}
								onclick={() => toggleTaste(taste)}
								class={cn(
									'min-h-11 rounded-lg border px-text-sm text-sm font-semibold lg:min-h-8',
									isPressed
										? 'border-brand-tint bg-brand-wash text-brand-strong'
										: 'text-ty-secondary',
								)}
							>
								{TASTE_LABEL[taste]()}
							</button>
						{/each}
					</div>
				</fieldset>
				<div class="border-t border-line-soft pt-box-sm">
					<label
						for="cocktail-show-disliked"
						class="flex min-h-11 cursor-pointer items-center gap-text-sm text-sm lg:min-h-8"
					>
						<input
							id="cocktail-show-disliked"
							type="checkbox"
							bind:checked={() => withDisliked, onShowDislikedChange}
							disabled={!shelfStore.isLoaded}
							class="size-4 shrink-0 appearance-auto accent-brand"
						/>
						<span>{m.cocktails_show_disliked()}</span>
					</label>
				</div>
			</div>
		</aside>

		<div class="flex min-w-0 flex-1 flex-col gap-grid-xl">
			{#if !shelfStore.isLoaded}
				<CocktailListSkeleton />
			{:else if isSearching}
				<SearchResult {query} results={shelfStore.search(query, filter)} {isFiltering}>
					{#snippet card(match)}
						{@render cocktailCard(match, true)}
					{/snippet}
				</SearchResult>
			{:else if shelfStore.bottleCount === 0 && !isFiltering}
				<EmptyShelf />
			{:else}
				{@render list(
					'ready',
					m.cocktails_ready(),
					filteredBuckets.ready.matches,
					filteredBuckets.ready.totalCount,
					6,
					true,
				)}
				{#each filteredBuckets.away as { missingCount, matches, totalCount, isOpenEnded } (missingCount)}
					{@render list(
						`away-${missingCount}`,
						isOpenEnded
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
