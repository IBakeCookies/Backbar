<script lang="ts">
	import type { CocktailListMatch } from '#lib/business/model/cocktail-list.ts';
	import { resolve } from '$app/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import X from '@lucide/svelte/icons/x';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import BarStats from '#lib/presentation/component/bar-stats.svelte';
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
	import { watchGridColumns } from '#lib/presentation/utils/grid-column.ts';
	import { getShelfGroupName } from '#lib/presentation/utils/shelf-group.ts';

	const shelfStore = getShelfStore();

	let query = $state('');
	let readyColumnCount = $state(1);

	const notMadeInAWhile = $derived(shelfStore.notMadeInAWhile);
</script>

<svelte:head><title>{m.app_name()}</title></svelte:head>

{#snippet cocktailCard(match: CocktailListMatch, withBadge = false, lastMadeAt?: number)}
	<CocktailCard
		cocktail={shelfStore.getCocktail(match.cocktailId)}
		{match}
		{lastMadeAt}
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
				{#if shelfStore.readyCount > readyColumnCount}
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
				<div
					class="card-grid"
					{@attach watchGridColumns((count) => {
						readyColumnCount = count;
					})}
				>
					{#each shelfStore.readyMatches.slice(0, readyColumnCount) as match (match.cocktailId)}
						{@render cocktailCard(match)}
					{/each}
				</div>
			{/if}
		</section>

		{#if notMadeInAWhile.length > 0}
			<section aria-labelledby="home-not-made" class="flex flex-col gap-grid-sm">
				<h2 id="home-not-made" class="list-heading">{m.home_not_made()}</h2>
				<div class="card-grid">
					{#each notMadeInAWhile.slice(0, readyColumnCount) as { match, lastMadeAt } (match.cocktailId)}
						{@render cocktailCard(match, false, lastMadeAt)}
					{/each}
				</div>
			</section>
		{/if}

		{#if shelfStore.unlockRanking.length > 0}
			<section aria-labelledby="home-buy-next" class="flex flex-col gap-grid-sm">
				<div>
					<h2 id="home-buy-next" class="list-heading">
						<TrendingUp class="size-4.5 text-brand" aria-hidden="true" />
						<span>{m.home_buy_next()}</span>
					</h2>
					<p class="mt-text-3xs text-sm text-ty-silent">{m.home_buy_next_hint()}</p>
				</div>
				<ol class="card-grid card-grid-3">
					{#each shelfStore.unlockRanking as row, index (row.ingredientIds[0])}
						<li class="flex min-w-0 card-shell gap-box-sm rounded-xl p-box-sm">
							<!-- The ordered list already gives each row its place to a screen reader. -->
							<span
								aria-hidden="true"
								class="flex size-8 flex-none items-center justify-center rounded-lg bg-surface-inset text-sm font-bold tabular-nums"
								>{index + 1}</span
							>
							<div class="flex min-w-0 flex-1 flex-col gap-text-xs">
								<div class="flex flex-wrap items-start justify-between gap-text-xs">
									<div class="flex flex-wrap gap-text-xs">
										{#each row.ingredientIds as ingredientId (ingredientId)}
											{@const name = localizeName(shelfStore.getName(ingredientId))}
											<Button
												variant="outline"
												size="sm"
												aria-label={m.cocktails_add({
													name,
												})}
												onclick={() => addIngredientToShelf(shelfStore, ingredientId)}
												class="h-11 sm:h-8"
											>
												<Plus aria-hidden="true" />{name}
											</Button>
										{/each}
									</div>
									<span
										class="shrink-0 label-badge border-success-tint bg-success-wash whitespace-nowrap text-success-strong"
										>{m.home_buy_next_ready({
											count: row.readyIds.length,
										})}</span
									>
								</div>
								<p class="text-sm text-ty-secondary">
									{m.home_buy_next_makes({
										names: row.readyIds
											.map((cocktailId) => shelfStore.getCocktail(cocktailId).name)
											.join(', '),
									})}
								</p>
								{#if row.closerCount > 0}
									<p class="text-xs text-ty-silent">
										{m.home_buy_next_closer({
											count: row.closerCount,
										})}
									</p>
								{/if}
							</div>
						</li>
					{/each}
				</ol>
			</section>
		{/if}

		<BarStats
			likedCocktails={shelfStore.likedCocktails}
			dislikedCocktails={shelfStore.dislikedCocktails}
			likedTags={shelfStore.likedTags}
			dislikedTags={shelfStore.dislikedTags}
			preferredStrength={shelfStore.preferredStrength}
			busiestBottles={shelfStore.busiestBottles}
			mostMade={shelfStore.mostMade}
			readyCount={shelfStore.readyCount}
			readyShare={shelfStore.readyShare}
			cocktailCount={shelfStore.cocktailCount}
			bottleCount={shelfStore.bottleCount}
		/>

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
