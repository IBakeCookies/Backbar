<script lang="ts">
	import { resolve } from '$app/paths';
	import Check from '@lucide/svelte/icons/check';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import RatingBadge from '#lib/presentation/component/rating-badge.svelte';
	import ReadinessBadge from '#lib/presentation/component/readiness-badge.svelte';
	import SeoHead from '#lib/presentation/component/seo-head.svelte';
	import { formatDate } from '#lib/presentation/utils/date.ts';
	import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';

	const shelfStore = getShelfStore();

	const counts = $derived(shelfStore.ibaCounts);
</script>

<SeoHead title="{m.iba_title()} — {m.app_name()}" description={m.iba_description()} />

<div class="flex flex-col gap-grid-lg">
	<div class="flex flex-col gap-text-2xs">
		<h1 class="text-2xl font-semibold tracking-tight text-ty-primary sm:text-3xl">
			{m.iba_title()}
		</h1>
		{#if shelfStore.isLoaded}
			<p class="text-ty-secondary">
				<span class="font-semibold text-ty-primary tabular-nums">{counts.madeCount}</span>
				{m.iba_made_count({
					cocktailCount: counts.recipeCount,
				})}
			</p>
			<p class="text-sm text-ty-silent">
				{m.iba_list({
					listCount: counts.listCount,
					missingCount: counts.missingRecipeCount,
				})}
			</p>
		{:else}
			<div aria-hidden="true" class="flex flex-col gap-text-sm pt-text-2xs">
				<span class="skeleton-block h-4 w-28"></span>
				<span class="skeleton-block h-3.5 w-full max-w-xl"></span>
			</div>
			<p class="sr-only">{m.shelf_loading()}</p>
		{/if}
		<p class="text-sm text-ty-silent">{m.iba_hint()}</p>
	</div>

	<div class="card-grid card-grid-3 items-start">
		{#if shelfStore.isLoaded}
			{#each shelfStore.ibaGroups as { name, madeCount, rows }, index (name.en)}
				{@const headingId = `iba-group-${index}`}
				<section aria-labelledby={headingId} class="card-shell rounded-xl p-box-md">
					<h2 id={headingId} class="list-heading flex-wrap">
						<span>{localizeName(name)}</span>
						<span class="count-badge">
							{m.cocktails_filtered_count({
								count: madeCount,
								totalCount: rows.length,
							})}
						</span>
					</h2>
					<ul class="mt-text-sm">
						{#each rows as { cocktail, missingCount, lastMadeAt } (cocktail.id)}
							<li class="relative flex min-h-11 items-center gap-box-xs divided-row">
								<span class="flex size-5 shrink-0 items-center justify-center rounded-md border">
									{#if lastMadeAt !== undefined}
										<Check role="img" aria-label={m.iba_made()} class="size-4 text-success" />
									{/if}
								</span>
								<a
									href={localizeHref(
										resolve('/(app)/cocktail/[id]', {
											id: cocktail.id,
										}),
									)}
									class="min-w-0 flex-1 font-semibold text-ty-primary after:absolute after:inset-0 hover:underline"
									>{cocktail.name}</a
								>
								{#if shelfStore.getRating(cocktail.id) === 'dislike'}
									<RatingBadge rating="dislike" />
								{/if}
								{#if lastMadeAt === undefined}
									<ReadinessBadge {missingCount} />
								{:else}
									<span class="shrink-0 text-xs text-ty-silent">{formatDate(lastMadeAt)}</span>
								{/if}
							</li>
						{/each}
					</ul>
				</section>
			{/each}
		{:else}
			{#each [1, 2, 3] as card (card)}
				<div aria-hidden="true" class="flex card-shell flex-col gap-text-md rounded-xl p-box-md">
					<span class="skeleton-block h-6 w-48"></span>
					{#each [1, 2, 3, 4, 5, 6] as row (row)}
						<span class="skeleton-block h-8 w-full"></span>
					{/each}
				</div>
			{/each}
		{/if}
	</div>
</div>
