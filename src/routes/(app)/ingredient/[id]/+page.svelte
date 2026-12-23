<script lang="ts">
	import type { PageProps } from './$types';
	import { resolve } from '$app/paths';
	import Check from '@lucide/svelte/icons/check';
	import Plus from '@lucide/svelte/icons/plus';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import CocktailCard from '#lib/presentation/component/cocktail-card.svelte';
	import CocktailListSkeleton from '#lib/presentation/component/cocktail-list-skeleton.svelte';
	import RatingBadge from '#lib/presentation/component/rating-badge.svelte';
	import { Button } from '#lib/presentation/component/ui/button/index.ts';
	import { onLinkClick } from '#lib/presentation/utils/double-click.ts';
	import { watchGridColumns } from '#lib/presentation/utils/grid-column.ts';
	import { localizeName, sortByLocalizedName } from '#lib/presentation/utils/locale.svelte.ts';
	import { addIngredientToShelf } from '#lib/presentation/utils/quick-add.ts';

	let { params }: PageProps = $props();

	const shelfStore = getShelfStore();
	const ingredientMatch = $derived(shelfStore.matchIngredient(params.id));

	let columnCount = $state(1);
</script>

<svelte:head>
	<title>
		{ingredientMatch ? localizeName(ingredientMatch.ingredient.name) : m.nav_shelf()} — {m.app_name()}
	</title>
</svelte:head>

{#snippet chip(href: string, text: string, isDisliked = false)}
	<li class="flex items-center gap-text-xs">
		<a
			{href}
			onclick={onLinkClick}
			class="inline-flex min-h-11 items-center rounded-lg bg-surface-inset px-text-sm text-sm font-medium text-ty-primary hover:underline sm:min-h-8"
			>{text}</a
		>
		{#if isDisliked}
			<RatingBadge rating="dislike" />
		{/if}
	</li>
{/snippet}

{#snippet standInList(id: string, title: string, ingredientIds: string[])}
	{#if ingredientIds.length > 0}
		<section aria-labelledby={id} class="card-shell rounded-xl p-box-md">
			<h2 {id} class="text-lg font-semibold tracking-tight text-ty-primary">{title}</h2>
			<ul class="mt-text-sm flex flex-wrap gap-text-xs">
				{#each sortByLocalizedName( ingredientIds, (ingredientId) => shelfStore.getName(ingredientId) ) as standIn (standIn.id)}
					{@render chip(
						localizeHref(
							resolve('/(app)/ingredient/[id]', {
								id: standIn.id,
							}),
						),
						standIn.name,
					)}
				{/each}
			</ul>
		</section>
	{/if}
{/snippet}

<div class="flex flex-col gap-grid-xl">
	{#if !shelfStore.isLoaded}
		<span aria-hidden="true" class="skeleton-block h-10 w-full max-w-sm"></span>
		<CocktailListSkeleton />
		<p class="sr-only">{m.shelf_loading()}</p>
	{:else if ingredientMatch === undefined}
		<h1 class="text-2xl font-semibold tracking-tight text-ty-primary sm:text-3xl">
			{m.ingredient_not_found()}
		</h1>
	{:else}
		{@const { ingredient, matches, search, isOwned, canBuy, readyIds, countsAsIds, replacedByIds } =
			ingredientMatch}
		{@const name = localizeName(ingredient.name)}
		<div class="flex flex-col gap-text-md">
			<h1 class="text-3xl leading-tight font-bold tracking-tight text-ty-primary sm:text-5xl">
				{name}
			</h1>
			{#if isOwned}
				<p
					class="inline-flex items-center gap-text-xs self-start label-badge border-success-tint bg-success-wash text-success-strong backdrop-blur"
				>
					<Check class="size-3.5" aria-hidden="true" />{m.cocktail_on_shelf()}
				</p>
			{/if}
		</div>

		<section aria-labelledby="ingredient-cocktails" class="flex flex-col gap-grid-sm">
			<div class="flex min-h-11 items-center justify-between gap-grid-sm">
				<h2 id="ingredient-cocktails" class="list-heading">
					{m.ingredient_cocktails({
						name,
					})}
				</h2>
				{#if matches.length > columnCount}
					<Button
						variant="outline"
						href={localizeHref(resolve('cocktails') + search)}
						class="h-11 px-box-sm"
					>
						{m.home_see_all({
							count: matches.length,
						})}
					</Button>
				{/if}
			</div>
			{#if matches.length === 0}
				<p class="text-sm text-ty-silent">{m.ingredient_no_cocktail()}</p>
			{:else}
				<div
					class="card-grid"
					{@attach watchGridColumns((count) => {
						columnCount = count;
					})}
				>
					{#each matches.slice(0, columnCount) as match (match.cocktailId)}
						<CocktailCard
							cocktail={shelfStore.getCocktail(match.cocktailId)}
							{match}
							summary={shelfStore.summarizeCocktail(match.cocktailId)}
							rating={shelfStore.getRating(match.cocktailId)}
							withBadge
							getName={(ingredientId) => shelfStore.getName(ingredientId)}
							onAdd={(ingredientId) => addIngredientToShelf(shelfStore, ingredientId)}
							isOnParty={shelfStore.hasPartyPick(match.cocktailId)}
							onPartyToggle={() => shelfStore.togglePartyPick(match.cocktailId)}
						/>
					{/each}
				</div>
			{/if}
		</section>

		<div class="card-grid card-grid-3 items-start">
			{#if canBuy}
				<section
					aria-labelledby="ingredient-buying"
					class="flex card-shell flex-col gap-text-md rounded-xl p-box-md"
				>
					<h2 id="ingredient-buying" class="text-lg font-semibold tracking-tight text-ty-primary">
						{m.ingredient_buying()}
					</h2>
					{#if readyIds.length === 0}
						<p class="text-sm text-ty-silent">{m.ingredient_buying_none()}</p>
					{:else}
						<ul class="flex flex-wrap gap-text-xs">
							{#each readyIds as cocktailId (cocktailId)}
								{@render chip(
									localizeHref(
										resolve('/(app)/cocktail/[id]', {
											id: cocktailId,
										}),
									),
									shelfStore.getCocktail(cocktailId).name,
									shelfStore.getRating(cocktailId) === 'dislike',
								)}
							{/each}
						</ul>
					{/if}
					<Button
						variant="outline"
						onclick={() => addIngredientToShelf(shelfStore, ingredient.id)}
						class="h-11 self-start px-box-sm"
					>
						<Plus aria-hidden="true" />{m.cocktails_add({
							name,
						})}
					</Button>
				</section>
			{/if}
			{@render standInList('ingredient-counts-as', m.ingredient_counts_as(), countsAsIds)}
			{@render standInList('ingredient-replaced-by', m.ingredient_replaced_by(), replacedByIds)}
		</div>
	{/if}
</div>
