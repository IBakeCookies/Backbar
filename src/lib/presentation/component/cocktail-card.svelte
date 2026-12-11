<script lang="ts">
	import type { CocktailListMatch } from '#lib/business/model/cocktail-list.ts';
	import type { ShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import type { Cocktail, TranslatableName } from '#lib/business/type/catalogue.ts';
	import type { Rating } from '#lib/business/type/rating.ts';
	import { resolve } from '$app/paths';
	import PartyPopper from '@lucide/svelte/icons/party-popper';
	import Plus from '@lucide/svelte/icons/plus';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import CocktailPhoto from '#lib/presentation/component/cocktail-photo.svelte';
	import RatingBadge from '#lib/presentation/component/rating-badge.svelte';
	import ReadinessBadge from '#lib/presentation/component/readiness-badge.svelte';
	import {
		formatCocktailMeta,
		formatIngredientNames,
	} from '#lib/presentation/utils/cocktail-meta.ts';
	import { cn } from '#lib/presentation/utils/index.ts';
	import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';
	import { TASTE_LABEL } from '#lib/presentation/utils/taste-label.ts';

	interface Props {
		cocktail: Cocktail;
		match: CocktailListMatch;
		summary: ReturnType<ShelfStore['summarizeCocktail']>;
		getName: (ingredientId: string) => TranslatableName;
		onAdd: (ingredientId: string) => void;
		isOnParty?: boolean;
		onPartyToggle?: () => void;
		rating?: Rating;
		withBadge?: boolean;
		class?: string;
	}

	let {
		cocktail,
		match,
		summary,
		getName,
		onAdd,
		isOnParty,
		onPartyToggle,
		rating,
		withBadge = false,
		class: className,
	}: Props = $props();

	// A double-clicked Add chip is gone by the second click, which then lands on a card.
	function onCardLinkClick(event: MouseEvent) {
		if (event.detail > 1) event.preventDefault();
	}

	// A double-click's second click would take the cocktail straight back off the party list.
	function onPartyClick(event: MouseEvent) {
		if (event.detail <= 1) onPartyToggle?.();
	}
</script>

<!-- The name's link stretches over the whole card; the buttons sit above it. -->
<article
	class={cn(
		'relative flex min-w-0 card-shell gap-box-sm rounded-xl p-box-sm transition-colors hover:bg-surface-card-hover',
		className,
	)}
>
	<CocktailPhoto
		photo={cocktail.photo}
		glassShape={summary.glassShape}
		liquidColor={summary.liquidColor}
		iconClass="size-8"
		glassClass="h-20 w-15 stroke-[1.75]"
		class="h-24 w-18 shrink-0 rounded-lg"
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
				<p class="mt-text-3xs text-xs text-ty-silent">{formatCocktailMeta(cocktail)}</p>
				<p class="mt-text-3xs text-sm text-ty-secondary">
					{formatIngredientNames(summary.ingredientIds, getName)}
				</p>
			</div>
			{#if withBadge || onPartyToggle}
				<div class="flex shrink-0 flex-col items-end gap-text-xs">
					{#if withBadge}
						<ReadinessBadge missingCount={match.missing.length} />
					{/if}
					{#if onPartyToggle}
						<button
							type="button"
							title={isOnParty
								? m.party_remove_cocktail({
										name: cocktail.name,
									})
								: m.party_add_cocktail({
										name: cocktail.name,
									})}
							onclick={onPartyClick}
							class={cn(
								'relative flex size-11 items-center justify-center rounded-lg border sm:size-8',
								isOnParty
									? 'border-brand-tint bg-brand-wash text-brand-strong'
									: 'text-ty-secondary hover:bg-surface-hover hover:text-ty-primary',
							)}
						>
							<PartyPopper class="size-4" aria-hidden="true" />
						</button>
					{/if}
				</div>
			{/if}
		</div>
		{#if summary.tastes.length > 0 || rating}
			<div class="flex flex-wrap gap-text-xs">
				{#if summary.tastes.length > 0}
					<ul aria-label={m.cocktails_taste()} class="flex flex-wrap gap-text-xs">
						{#each summary.tastes as taste (taste)}
							<li class="label-badge border-brand-tint bg-brand-wash text-brand-strong">
								{TASTE_LABEL[taste]()}
							</li>
						{/each}
					</ul>
				{/if}
				{#if rating}
					<RatingBadge {rating} />
				{/if}
			</div>
		{/if}
		{#if match.missing.length > 0}
			<div class="flex flex-wrap items-center gap-text-xs">
				<span class="text-2xs font-bold tracking-wide uppercase">{m.cocktails_missing()}</span>
				{#each match.missing as ingredientId (ingredientId)}
					{@const name = localizeName(getName(ingredientId))}
					<button
						type="button"
						aria-label={m.cocktails_add({
							name,
						})}
						onclick={() => onAdd(ingredientId)}
						class="relative inline-flex min-h-11 items-center gap-text-3xs rounded-lg border border-warning-tint bg-warning-wash px-text-sm text-sm font-semibold text-warning-strong hover:border-warning-line sm:min-h-8"
					>
						<Plus class="size-3" aria-hidden="true" />
						<span>{name}</span>
					</button>
				{/each}
			</div>
		{/if}
	</div>
</article>
