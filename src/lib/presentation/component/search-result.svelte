<script lang="ts">
	import type { CocktailListMatch } from '#lib/business/model/cocktail-list.ts';
	import type { Snippet } from 'svelte';
	import * as m from '#lib/paraglide/messages.js';
	import { cn } from '#lib/presentation/utils/index.ts';

	interface Props {
		query: string;
		results: CocktailListMatch[];
		isFiltering?: boolean;
		card: Snippet<[CocktailListMatch]>;
		class?: string;
	}

	let { query, results, isFiltering = false, card, class: className }: Props = $props();
</script>

<section aria-labelledby="cocktail-results" class={cn('flex flex-col gap-grid-sm', className)}>
	<h2
		id="cocktail-results"
		class="text-lg font-semibold tracking-tight wrap-break-word text-ty-primary"
	>
		{m.cocktails_results({
			count: results.length,
			query: query.trim(),
		})}
	</h2>
	{#if results.length === 0}
		<p class="text-sm wrap-break-word text-ty-silent">
			{isFiltering
				? m.cocktails_filtered_nothing()
				: m.cocktails_no_results({
						query: query.trim(),
					})}
		</p>
	{:else}
		<div class="card-grid">
			{#each results as match (match.cocktailId)}
				{@render card(match)}
			{/each}
		</div>
	{/if}
</section>
