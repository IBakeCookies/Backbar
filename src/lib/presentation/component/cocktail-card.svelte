<script lang="ts">
	import type { CocktailListMatch } from '#lib/business/model/cocktail-list.ts';
	import type { ShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import type { Cocktail, TranslatableName } from '#lib/business/type/catalogue.ts';
	import type { Rating } from '#lib/business/type/rating.ts';
	import { resolve } from '$app/paths';
	import ArrowRightLeft from '@lucide/svelte/icons/arrow-right-left';
	import Plus from '@lucide/svelte/icons/plus';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import CocktailPhoto from '#lib/presentation/component/cocktail-photo.svelte';
	import ReadinessBadge from '#lib/presentation/component/readiness-badge.svelte';
	import { formatAbv } from '#lib/presentation/utils/amount.ts';
	import { cn } from '#lib/presentation/utils/index.ts';
	import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';
	import { TASTE_LABEL } from '#lib/presentation/utils/taste-label.ts';

	interface Props {
		cocktail: Cocktail;
		match: CocktailListMatch;
		summary: ReturnType<ShelfStore['summarizeCocktail']>;
		getName: (ingredientId: string) => TranslatableName;
		onAdd: (ingredientId: string) => void;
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
		rating,
		withBadge = false,
		class: className,
	}: Props = $props();

	function formatMeta({ glass, abv }: Cocktail) {
		return [glass && localizeName(glass), abv !== null && formatAbv(abv)]
			.filter(Boolean)
			.join(' · ');
	}

	// A double-clicked Add chip is gone by the second click, which then lands on a card.
	function onCardLinkClick(event: MouseEvent) {
		if (event.detail > 1) event.preventDefault();
	}
</script>

<!-- The name's link stretches over the whole card; the chips sit above it. -->
<article
	class={cn(
		'relative flex min-w-0 card-shell gap-box-sm rounded-xl p-box-sm transition-colors hover:bg-surface-card-hover',
		className,
	)}
>
	<CocktailPhoto photo={cocktail.photo} iconClass="size-8" class="h-24 w-18 shrink-0 rounded-lg" />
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
				<p class="mt-text-3xs text-sm text-ty-secondary">
					{summary.ingredientIds
						.map((ingredientId) => localizeName(getName(ingredientId)))
						.join(' · ')}
				</p>
			</div>
			{#if withBadge}
				<ReadinessBadge missingCount={match.missing.length} />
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
					<span class="label-badge text-ty-secondary">
						{rating === 'like' ? m.cocktails_liked() : m.cocktails_disliked()}
					</span>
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
		{#if match.standIns.length > 0}
			<ul class="flex flex-col gap-text-3xs">
				{#each match.standIns as standIn (`${standIn.ingredientId} ${standIn.filledBy}`)}
					{@const ingredient = localizeName(getName(standIn.ingredientId))}
					{@const bottle = localizeName(getName(standIn.filledBy))}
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
