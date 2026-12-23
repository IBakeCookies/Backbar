<script lang="ts">
	import type { CocktailListMatch } from '#lib/business/model/cocktail-list.ts';
	import { resolve } from '$app/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import X from '@lucide/svelte/icons/x';
	import * as m from '#lib/paraglide/messages.js';
	import { locales, localizeHref } from '#lib/paraglide/runtime.js';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import BarStats from '#lib/presentation/component/bar-stats.svelte';
	import CocktailCard from '#lib/presentation/component/cocktail-card.svelte';
	import CocktailListSkeleton from '#lib/presentation/component/cocktail-list-skeleton.svelte';
	import EmptyShelf from '#lib/presentation/component/empty-shelf.svelte';
	import RatingBadge from '#lib/presentation/component/rating-badge.svelte';
	import SearchBox from '#lib/presentation/component/search-box.svelte';
	import SearchResult from '#lib/presentation/component/search-result.svelte';
	import SeoHead from '#lib/presentation/component/seo-head.svelte';
	import ShelfHeader from '#lib/presentation/component/shelf-header.svelte';
	import { Button } from '#lib/presentation/component/ui/button/index.ts';
	import { formatDate } from '#lib/presentation/utils/date.ts';
	import { cn } from '#lib/presentation/utils/index.ts';
	import { localizeName, sortByLocalizedName } from '#lib/presentation/utils/locale.svelte.ts';
	import {
		addIngredientToShelf,
		addStarterBarToShelf,
		markIngredientBought,
		removeIngredientFromRunningLow,
		removeIngredientFromShelf,
	} from '#lib/presentation/utils/quick-add.ts';
	import { watchGridColumns } from '#lib/presentation/utils/grid-column.ts';
	import { getShelfGroupName } from '#lib/presentation/utils/shelf-group.ts';

	const shelfStore = getShelfStore();

	let query = $state('');
	let readyColumnCount = $state(1);
	// Below `sm` On my shelf folds to a summary; it starts folded on every visit.
	let isShelfOpen = $state(false);

	const notMadeInAWhile = $derived(shelfStore.notMadeInAWhile);
	const runningLow = $derived(
		sortByLocalizedName(shelfStore.runningLowIds, (ingredientId) =>
			shelfStore.getName(ingredientId),
		),
	);

	// The row leaves on the first click and the next one moves up, so a double-click would take both.
	function onBoughtClick(event: MouseEvent, ingredientId: string) {
		if (event.detail <= 1) markIngredientBought(shelfStore, ingredientId);
	}

	function onRunningLowRemoveClick(event: MouseEvent, ingredientId: string) {
		if (event.detail <= 1) removeIngredientFromRunningLow(shelfStore, ingredientId);
	}
</script>

<SeoHead
	title="{m.app_name()} — {m.home_title()}"
	description={m.home_description()}
	jsonLd={{
		'@context': 'https://schema.org',
		'@type': 'WebApplication',
		name: m.app_name(),
		description: m.home_description(),
		applicationCategory: 'LifestyleApplication',
		operatingSystem: 'Any',
		browserRequirements: 'Requires JavaScript',
		inLanguage: [...locales],
		offers: {
			'@type': 'Offer',
			price: '0',
			priceCurrency: 'EUR',
		},
	}}
/>

{#snippet cocktailCard(match: CocktailListMatch, withBadge = false)}
	<CocktailCard
		cocktail={shelfStore.getCocktail(match.cocktailId)}
		{match}
		summary={shelfStore.summarizeCocktail(match.cocktailId)}
		rating={shelfStore.getRating(match.cocktailId)}
		{withBadge}
		getName={(ingredientId) => shelfStore.getName(ingredientId)}
		onAdd={(ingredientId) => addIngredientToShelf(shelfStore, ingredientId)}
		isOnParty={shelfStore.hasPartyPick(match.cocktailId)}
		onPartyToggle={() => shelfStore.togglePartyPick(match.cocktailId)}
	/>
{/snippet}

{#snippet heading(id: string, title: string, count: number)}
	<h2 {id} class="list-heading">
		<span>{title}</span>
		<span class="count-badge">{count}</span>
	</h2>
{/snippet}

{#snippet runningLowList()}
	{#if runningLow.length > 0}
		<section aria-labelledby="home-running-low" class="flex flex-col gap-grid-sm">
			{@render heading('home-running-low', m.home_running_low(), runningLow.length)}
			<ul class="card-rows">
				{#each runningLow as { id, name } (id)}
					<li class="card-row flex items-center justify-between gap-text-sm">
						<div class="flex min-w-0 flex-wrap items-center gap-text-xs">
							<span class="min-w-0 font-medium wrap-break-word hyphens-auto text-ty-primary"
								>{name}</span
							>
							{#if !shelfStore.has(id)}
								<span class="label-badge border-warning-tint bg-warning-wash text-warning-strong"
									>{m.home_running_low_out()}</span
								>
							{/if}
						</div>
						<div class="flex shrink-0 items-center">
							<Button
								variant="outline"
								size="sm"
								aria-label={m.home_running_low_bought_label({
									name,
								})}
								onclick={(event) => onBoughtClick(event, id)}
								class="h-11 sm:h-8"
							>
								{m.home_running_low_bought()}
							</Button>
							<button
								type="button"
								aria-label={m.home_running_low_remove({
									name,
								})}
								onclick={(event) => onRunningLowRemoveClick(event, id)}
								class="icon-action"
							>
								<X class="size-4" aria-hidden="true" />
							</button>
						</div>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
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
		<EmptyShelf
			starterNames={shelfStore.starterBottleIds.map((id) => shelfStore.getName(id))}
			onStart={() => addStarterBarToShelf(shelfStore)}
		/>
		{@render runningLowList()}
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
			{#if notMadeInAWhile.length > 0}
				<section aria-labelledby="home-not-made" class="flex flex-wrap items-center gap-text-sm">
					<h2
						id="home-not-made"
						class="text-xs font-bold tracking-wide text-ty-secondary uppercase"
					>
						{m.home_not_made()}
					</h2>
					<ul class="flex flex-wrap gap-text-sm">
						{#each notMadeInAWhile as { cocktail, lastMadeAt } (cocktail.id)}
							<!-- The name's link stretches over the whole pill, as on a cocktail card. -->
							<li
								class="relative inline-flex min-h-11 items-center gap-text-xs rounded-lg border bg-control px-text-md text-sm font-medium backdrop-blur hover:bg-control-hover sm:min-h-8"
							>
								<a
									href={localizeHref(
										resolve('/(app)/cocktail/[id]', {
											id: cocktail.id,
										}),
									)}
									class="after:absolute after:inset-0">{cocktail.name}</a
								>
								<span class="text-xs text-ty-silent">· {formatDate(lastMadeAt)}</span>
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		</section>

		{@render runningLowList()}

		{#if shelfStore.unlockRanking.length > 0}
			<section aria-labelledby="home-buy-next" class="flex flex-col gap-grid-sm">
				<div>
					<h2 id="home-buy-next" class="list-heading">
						<TrendingUp class="size-4.5 text-brand" aria-hidden="true" />
						<span>{m.home_buy_next()}</span>
					</h2>
					<p class="mt-text-3xs text-sm text-ty-silent">{m.home_buy_next_hint()}</p>
				</div>
				<ol class="card-rows">
					{#each shelfStore.unlockRanking as row, index (row.ingredientIds[0])}
						<li class="flex flex-col gap-text-sm card-row">
							<!-- The counts sit beside the bottles, or wrap below them when there is no room. -->
							<div class="flex flex-wrap items-center justify-between gap-text-sm">
								<div class="flex flex-wrap items-center gap-text-xs">
									<!-- The ordered list already gives each row its place to a screen reader. -->
									<span
										aria-hidden="true"
										class="flex size-7 flex-none items-center justify-center rounded-lg bg-surface-inset text-sm font-bold tabular-nums"
										>{index + 1}</span
									>
									{#each row.ingredientIds as ingredientId, bottleIndex (ingredientId)}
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
										{#if bottleIndex === 0 && row.ingredientIds.length > 1}
											<span class="text-xs text-ty-silent">{m.home_buy_next_or()}</span>
										{/if}
									{/each}
								</div>
								<div class="flex items-center gap-text-xs whitespace-nowrap">
									{#if row.closerCount > 0}
										<span class="text-xs text-ty-silent">
											{m.home_buy_next_closer({
												count: row.closerCount,
											})}
										</span>
									{/if}
									{#if row.readyIds.length > 0}
										<span
											class="label-badge border-success-tint bg-success-wash text-success-strong"
											>{m.home_buy_next_ready({
												count: row.readyIds.length,
											})}</span
										>
									{/if}
									{#if row.dislikedReadyIds.length > 0}
										<span class="text-xs text-ty-silent">
											{row.readyIds.length > 0 ? '· ' : ''}{m.home_buy_next_disliked({
												count: row.dislikedReadyIds.length,
											})}
										</span>
									{/if}
								</div>
							</div>
							<p class="line-clamp-2 text-sm text-ty-secondary">
								{#each row.allReadyIds as cocktailId, nameIndex (cocktailId)}
									{@const name = shelfStore.getCocktail(cocktailId).name}
									<!-- The comma joins the name, not the markup's whitespace, which would sit before it. -->
									{nameIndex > 0
										? `, ${name}`
										: name}{#if shelfStore.getRating(cocktailId) === 'dislike'}
										<RatingBadge rating="dislike" class="ml-text-xs" />
									{/if}
								{/each}
							</p>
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
			ibaCounts={shelfStore.ibaCounts}
			readyCount={shelfStore.readyCount}
			readyShare={shelfStore.readyShare}
			cocktailCount={shelfStore.cocktailCount}
			bottleCount={shelfStore.bottleCount}
		>
			{#snippet shelf(placement)}
				<section
					aria-labelledby="home-owned"
					class={cn('flex card-shell flex-col gap-box-md rounded-xl p-box-md', placement)}
				>
					<div class="flex min-h-11 flex-wrap items-center justify-between gap-grid-sm">
						{@render heading('home-owned', m.home_owned(), shelfStore.bottleCount)}
						<Button variant="outline" href={localizeHref(resolve('shelf'))} class="h-11 px-box-sm">
							<Plus aria-hidden="true" />
							{m.home_add_ingredients()}
						</Button>
					</div>
					{#if !isShelfOpen}
						<p class="text-sm text-ty-secondary sm:hidden">
							{shelfStore.ownedGroups
								.map((group) =>
									m.home_owned_group({
										name: getShelfGroupName(shelfStore, group.id),
										count: group.rows.length,
									}),
								)
								.join(' · ')}
						</p>
						<Button variant="outline" onclick={() => (isShelfOpen = true)} class="h-11 sm:hidden">
							{m.home_owned_show_all({
								count: shelfStore.bottleCount,
							})}
						</Button>
					{/if}
					<div
						class={cn(
							'grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-x-grid-lg gap-y-grid-md',
							!isShelfOpen && 'max-sm:hidden',
						)}
					>
						{#each shelfStore.ownedGroups as group (group.id)}
							{@const headingId = `home-group-${group.id ?? 'other'}`}
							<section aria-labelledby={headingId} class="flex min-w-0 flex-col gap-text-sm">
								<h3
									id={headingId}
									class="flex gap-text-sm text-xs font-bold tracking-wide uppercase"
								>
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
			{/snippet}
		</BarStats>
	{/if}
</div>
