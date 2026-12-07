<script lang="ts">
	import type { CocktailListMatch } from '#lib/business/model/cocktail-list.ts';
	import { resolve } from '$app/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import CocktailCard from '#lib/presentation/component/cocktail-card.svelte';
	import CocktailListSkeleton from '#lib/presentation/component/cocktail-list-skeleton.svelte';
	import EmptyShelf from '#lib/presentation/component/empty-shelf.svelte';
	import SearchBox from '#lib/presentation/component/search-box.svelte';
	import SearchResult from '#lib/presentation/component/search-result.svelte';
	import ShelfHeader from '#lib/presentation/component/shelf-header.svelte';
	import { Button } from '#lib/presentation/component/ui/button/index.ts';
	import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';
	import {
		addIngredientToShelf,
		removeIngredientFromShelf,
	} from '#lib/presentation/utils/quick-add.ts';
	import { getShelfGroupName } from '#lib/presentation/utils/shelf-group.ts';

	const READY_CAP = 3;

	const shelfStore = getShelfStore();

	let query = $state('');
</script>

<svelte:head><title>{m.app_name()}</title></svelte:head>

{#snippet cocktailCard(match: CocktailListMatch, withBadge = false)}
	<CocktailCard
		cocktail={shelfStore.getCocktail(match.cocktailId)}
		{match}
		{withBadge}
		getName={(ingredientId) => shelfStore.getName(ingredientId)}
		onAdd={(ingredientId) => addIngredientToShelf(shelfStore, ingredientId)}
	/>
{/snippet}

{#snippet heading(id: string, title: string, count: number)}
	<h2 {id} class="list-heading">
		<span>{title}</span>
		<span class="count-badge">{count}</span>
	</h2>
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

		<SearchBox
			class="max-w-md flex-[1_1_18rem]"
			bind:value={query}
			isDisabled={!shelfStore.isLoaded}
		/>
	</div>

	{#if !shelfStore.isLoaded}
		<CocktailListSkeleton />
	{:else if query.trim() !== ''}
		<SearchResult {query} results={shelfStore.search(query)}>
			{#snippet card(match)}
				{@render cocktailCard(match, true)}
			{/snippet}
		</SearchResult>
	{:else if shelfStore.bottleCount === 0}
		<EmptyShelf />
	{:else}
		<section aria-labelledby="home-ready" class="flex flex-col gap-grid-sm">
			<div class="flex min-h-11 items-center justify-between gap-grid-sm">
				{@render heading('home-ready', m.cocktails_ready(), shelfStore.readyCount)}
				{#if shelfStore.readyCount > READY_CAP}
					<Button
						variant="outline"
						href={localizeHref(resolve('cocktails'))}
						class="h-11 px-box-sm"
					>
						{m.home_see_all({
							count: shelfStore.readyCount,
						})}
					</Button>
				{/if}
			</div>
			{#if shelfStore.readyCount === 0}
				<p class="text-sm text-ty-silent">{m.cocktails_nothing()}</p>
			{:else}
				<div class="card-grid">
					{#each shelfStore.readyMatches.slice(0, READY_CAP) as match (match.cocktailId)}
						{@render cocktailCard(match)}
					{/each}
				</div>
			{/if}
		</section>

		<section aria-labelledby="home-owned" class="flex flex-col gap-grid-sm">
			<div class="flex min-h-11 items-center justify-between gap-grid-sm">
				{@render heading('home-owned', m.home_owned(), shelfStore.bottleCount)}
				<Button variant="outline" href={localizeHref(resolve('shelf'))} class="h-11 px-box-sm">
					<Plus aria-hidden="true" />
					{m.home_add_ingredients()}
				</Button>
			</div>
			<div
				class="grid card-shell grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-x-grid-lg gap-y-grid-md rounded-xl p-box-md"
			>
				{#each shelfStore.ownedGroups as group (group.id)}
					{@const headingId = `home-group-${group.id ?? 'other'}`}
					<section aria-labelledby={headingId} class="flex min-w-0 flex-col gap-text-sm">
						<h3 id={headingId} class="flex gap-text-sm text-xs font-bold tracking-wide uppercase">
							<span>{getShelfGroupName(shelfStore, group.id)}</span>
							<span class="text-ty-silent tabular-nums">{group.rows.length}</span>
						</h3>
						<ul class="flex flex-wrap gap-text-xs">
							{#each group.rows as row (row.id)}
								{@const name = localizeName(shelfStore.getName(row.id))}
								<li
									class="inline-flex items-center rounded-lg bg-surface-inset pl-text-sm text-sm font-medium text-ty-primary"
								>
									<span>{name}</span>
									<button
										type="button"
										aria-label={m.home_remove({
											name,
										})}
										onclick={() => removeIngredientFromShelf(shelfStore, row.id)}
										class="flex size-11 items-center justify-center rounded-md text-ty-secondary hover:text-ty-primary sm:size-8"
									>
										<X class="size-3.5" aria-hidden="true" />
									</button>
								</li>
							{/each}
						</ul>
					</section>
				{/each}
			</div>
		</section>
	{/if}
</div>
