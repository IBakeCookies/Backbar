<script lang="ts">
	import type { ShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import type { Cocktail } from '#lib/business/type/catalogue.ts';
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import ReadinessBadge from '#lib/presentation/component/readiness-badge.svelte';
	import { Button } from '#lib/presentation/component/ui/button/index.ts';
	import { formatAbv, formatPercent } from '#lib/presentation/utils/amount.ts';
	import { watchGridColumns } from '#lib/presentation/utils/grid-column.ts';
	import { cn } from '#lib/presentation/utils/index.ts';
	import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';
	import { STRENGTH_LABEL } from '#lib/presentation/utils/strength-label.ts';

	interface Props {
		likedCocktails: ShelfStore['likedCocktails'];
		dislikedCocktails: ShelfStore['dislikedCocktails'];
		likedTags: ShelfStore['likedTags'];
		dislikedTags: ShelfStore['dislikedTags'];
		preferredStrength: ShelfStore['preferredStrength'];
		busiestBottles: ShelfStore['busiestBottles'];
		mostMade: ShelfStore['mostMade'];
		ibaCounts: ShelfStore['ibaCounts'];
		readyCount: number;
		readyShare: number;
		cocktailCount: number;
		bottleCount: number;
		/** The grid's last card, given the classes that place it. */
		shelf: Snippet<[string]>;
		class?: string;
	}

	let {
		likedCocktails,
		dislikedCocktails,
		likedTags,
		dislikedTags,
		preferredStrength,
		busiestBottles,
		mostMade,
		ibaCounts,
		readyCount,
		readyShare,
		cocktailCount,
		bottleCount,
		shelf,
		class: className,
	}: Props = $props();

	let columnCount = $state(1);

	// Four columns would leave the slot after the three cards empty; Your taste fills it.
	const isTasteWide = $derived(columnCount >= 4);

	// Three or four columns: Your bar in numbers spans two rows, the shelf fills the cells beside it.
	const isNumbersTall = $derived(columnCount >= 3);

	// Weak to strong, lightest to fullest; a legend dot takes its segment's fill.
	const BANDS = [
		{
			strength: 'weak',
			fill: 'bg-brand-tint',
			dot: 'before:bg-brand-tint',
		},
		{
			strength: 'medium',
			fill: 'bg-brand-line',
			dot: 'before:bg-brand-line',
		},
		{
			strength: 'strong',
			fill: 'bg-brand',
			dot: 'before:bg-brand',
		},
	] as const;
</script>

{#snippet partHeading(id: string, title: string)}
	<h3 {id} class="text-xs font-bold tracking-wide text-ty-secondary uppercase">{title}</h3>
{/snippet}

{#snippet hint(text: string)}
	<p class="mt-text-xs text-sm text-ty-silent">{text}</p>
{/snippet}

{#snippet meter(share: number, trackClass: string)}
	<div aria-hidden="true" class={cn('overflow-hidden rounded-lg bg-control', trackClass)}>
		<div class="h-full rounded-lg bg-brand" style:width="{share * 100}%"></div>
	</div>
{/snippet}

{#snippet shareMeter(count: number, label: string, share: number)}
	<p class="mt-text-xs flex flex-wrap items-baseline gap-x-text-sm">
		<span class="text-3xl font-bold tracking-tight tabular-nums">{count}</span>
		<span class="text-sm text-ty-silent">{label}</span>
		<span class="ml-auto text-sm font-semibold text-ty-silent tabular-nums">
			{formatPercent(share)}
		</span>
	</p>
	{@render meter(share, 'mt-text-sm h-2')}
{/snippet}

{#snippet cocktailLink(cocktail: Cocktail, linkClass: string)}
	<a
		href={localizeHref(
			resolve('/(app)/cocktail/[id]', {
				id: cocktail.id,
			}),
		)}
		class={cn('hover:underline', linkClass)}>{cocktail.name}</a
	>
{/snippet}

{#snippet tagPart(
	id: string,
	title: string,
	tags: ShelfStore['likedTags'],
	emptyHint: string,
	chipClass: string,
)}
	<section aria-labelledby={id}>
		{@render partHeading(id, title)}
		{#if tags.length === 0}
			{@render hint(emptyHint)}
		{:else}
			<ul class="mt-text-sm flex flex-wrap gap-text-xs">
				{#each tags as { tag, count } (tag.en)}
					<li
						class={cn(
							'inline-flex items-center gap-text-xs rounded-lg border px-text-sm py-text-3xs text-sm font-semibold',
							chipClass,
						)}
					>
						{localizeName(tag)}
						<span class="font-medium">
							{m.home_tag_count({
								count,
							})}
						</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
{/snippet}

{#snippet total(label: string, value: number)}
	<div class="rounded-lg bg-surface-inset px-box-sm py-text-md">
		<dt class="text-xs text-ty-secondary">{label}</dt>
		<dd class="mt-text-3xs text-xl font-semibold tabular-nums">{value}</dd>
	</div>
{/snippet}

<div
	class={cn('card-grid', className)}
	{@attach watchGridColumns((count) => {
		columnCount = count;
	})}
>
	<section
		aria-labelledby="bar-stats-likes"
		class="flex card-shell flex-col gap-box-md rounded-xl p-box-md"
	>
		<h2 id="bar-stats-likes" class="list-heading">{m.home_likes()}</h2>
		<section aria-labelledby="bar-stats-liked">
			{@render partHeading('bar-stats-liked', m.home_liked())}
			{#if likedCocktails.length === 0}
				{@render hint(m.home_liked_empty())}
			{:else}
				<ul class="mt-text-xs">
					{#each likedCocktails as { cocktail, missingCount } (cocktail.id)}
						<li
							class="flex items-center justify-between gap-box-xs border-t border-line-soft py-box-xs"
						>
							{@render cocktailLink(cocktail, 'font-semibold text-ty-primary')}
							<ReadinessBadge {missingCount} />
						</li>
					{/each}
				</ul>
			{/if}
		</section>
		<section aria-labelledby="bar-stats-disliked">
			{@render partHeading('bar-stats-disliked', m.home_disliked())}
			{#if dislikedCocktails.length === 0}
				{@render hint(m.home_disliked_empty())}
			{:else}
				<ul class="mt-text-xs">
					{#each dislikedCocktails as cocktail (cocktail.id)}
						<li class="border-t border-line-soft py-box-xs">
							{@render cocktailLink(cocktail, 'text-ty-silent')}
						</li>
					{/each}
				</ul>
				<p class="mt-text-xs text-xs text-ty-silent">{m.home_disliked_note()}</p>
			{/if}
		</section>
	</section>

	<section
		aria-labelledby="bar-stats-taste"
		class={cn(
			'flex card-shell flex-col gap-box-md rounded-xl p-box-md',
			isTasteWide && 'col-span-2',
		)}
	>
		<h2 id="bar-stats-taste" class="list-heading">{m.home_taste()}</h2>
		<div class={cn('grid gap-box-md', isTasteWide && 'grid-cols-2')}>
			{@render tagPart(
				'bar-stats-liked-tags',
				m.home_liked_tags(),
				likedTags,
				m.home_liked_tags_empty(),
				'border-success-tint bg-success-wash text-success-strong',
			)}
			{@render tagPart(
				'bar-stats-disliked-tags',
				m.home_disliked_tags(),
				dislikedTags,
				m.home_disliked_tags_empty(),
				'border-transparent bg-control text-ty-secondary',
			)}
		</div>
		<section aria-labelledby="bar-stats-strength">
			{@render partHeading('bar-stats-strength', m.home_strength())}
			{#if preferredStrength === undefined}
				{@render hint(m.home_strength_empty())}
			{:else}
				{@const { averageAbv, strength, shares } = preferredStrength}
				<p class="mt-text-xs flex flex-wrap items-baseline gap-x-text-md">
					<span class="text-3xl font-bold tracking-tight tabular-nums">
						{formatAbv(averageAbv)}
					</span>
					<span class="text-sm text-ty-silent">
						{m.home_strength_band({
							strength: STRENGTH_LABEL[strength](),
						})}
					</span>
				</p>
				<div aria-hidden="true" class="mt-text-md flex h-2.5 overflow-hidden rounded-lg bg-control">
					{#each BANDS as { strength, fill } (strength)}
						<span class={fill} style:width="{shares[strength] * 100}%"></span>
					{/each}
				</div>
				<ul class="mt-text-md flex flex-wrap gap-x-box-md gap-y-text-xs text-sm">
					{#each BANDS as { strength, dot } (strength)}
						<li class="flex items-center gap-text-xs before:size-2.5 before:rounded-full {dot}">
							{STRENGTH_LABEL[strength]()}
							<strong class="tabular-nums">{formatPercent(shares[strength])}</strong>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</section>

	<section
		aria-labelledby="bar-stats-numbers"
		class={cn(
			'flex card-shell flex-col gap-box-md rounded-xl p-box-md',
			isNumbersTall && 'row-span-2',
		)}
	>
		<h2 id="bar-stats-numbers" class="list-heading">{m.home_numbers()}</h2>
		<section aria-labelledby="bar-stats-availability">
			{@render partHeading('bar-stats-availability', m.home_availability())}
			{@render shareMeter(
				readyCount,
				m.home_availability_ready({
					cocktailCount,
				}),
				readyShare,
			)}
		</section>
		<dl class="grid grid-cols-2 gap-text-md">
			{@render total(m.home_total_cocktails(), cocktailCount)}
			{@render total(m.home_total_bottles(), bottleCount)}
			{@render total(m.home_liked(), likedCocktails.length)}
			{@render total(m.home_disliked(), dislikedCocktails.length)}
		</dl>
		<section aria-labelledby="bar-stats-busiest">
			{@render partHeading('bar-stats-busiest', m.home_busiest_bottles())}
			{#if busiestBottles.length === 0}
				{@render hint(m.home_busiest_bottles_empty())}
			{:else}
				{@render hint(
					m.home_busiest_bottles_ready({
						count: readyCount,
					}),
				)}
				<ul class="mt-text-sm flex flex-col gap-text-sm text-sm">
					{#each busiestBottles as bottle (bottle.ingredientId)}
						<li class="flex flex-wrap gap-x-text-xs">
							<span class="flex-1 font-semibold">{localizeName(bottle.name)}</span>
							<!-- Drawn under the row, but ahead of the count so the row's text ends on its number. -->
							{@render meter(
								bottle.cocktailCount / readyCount,
								'order-last mt-text-2xs h-1.5 basis-full',
							)}
							<strong class="tabular-nums">{bottle.cocktailCount}</strong>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
		<section aria-labelledby="bar-stats-most-made">
			{@render partHeading('bar-stats-most-made', m.home_most_made())}
			{#if mostMade.length === 0}
				{@render hint(m.home_most_made_empty())}
			{:else}
				<ol class="mt-text-xs">
					{#each mostMade as { cocktail, count } (cocktail.id)}
						<li
							class="flex items-center justify-between gap-box-xs border-t border-line-soft py-box-xs"
						>
							{@render cocktailLink(cocktail, 'font-semibold text-ty-primary')}
							<strong class="tabular-nums">{count}</strong>
						</li>
					{/each}
				</ol>
			{/if}
		</section>
		<section aria-labelledby="bar-stats-iba">
			{@render partHeading('bar-stats-iba', m.iba_title())}
			{@render shareMeter(
				ibaCounts.madeCount,
				m.iba_made_count({
					cocktailCount: ibaCounts.recipeCount,
				}),
				ibaCounts.madeCount / ibaCounts.recipeCount,
			)}
			<Button
				variant="outline"
				href={localizeHref(resolve('iba'))}
				class="mt-text-md h-11 px-box-sm"
			>
				{m.home_iba_see_list()}
			</Button>
		</section>
	</section>

	{@render shelf(isNumbersTall ? 'col-[1/-2]' : 'col-span-full')}
</div>
