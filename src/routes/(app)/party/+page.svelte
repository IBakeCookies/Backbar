<script lang="ts">
	import { resolve } from '$app/paths';
	import X from '@lucide/svelte/icons/x';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import Stepper from '#lib/presentation/component/stepper.svelte';
	import { Button } from '#lib/presentation/component/ui/button/index.ts';

	const shelfStore = getShelfStore();
</script>

<svelte:head><title>{m.party_title()} — {m.app_name()}</title></svelte:head>

<div class="flex flex-col gap-grid-lg">
	<h1 id="party-title" class="text-2xl font-semibold tracking-tight text-ty-primary sm:text-3xl">
		{m.party_title()}
	</h1>

	{#if !shelfStore.isLoaded}
		<div aria-hidden="true" class="flex card-shell flex-col gap-text-md rounded-xl p-box-md">
			{#each [1, 2, 3] as row (row)}
				<span class="skeleton-block h-11 w-full"></span>
			{/each}
		</div>
		<p class="sr-only">{m.shelf_loading()}</p>
	{:else if shelfStore.partyPicks.length === 0}
		<div class="flex card-shell flex-col items-start gap-text-sm rounded-xl p-box-md">
			<p class="leading-relaxed">{m.party_empty()}</p>
			<Button href={localizeHref(resolve('cocktails'))} class="h-11 px-box-md">
				{m.party_browse()}
			</Button>
		</div>
	{:else}
		<ul aria-labelledby="party-title" class="card-shell rounded-xl px-box-md py-box-xs">
			{#each shelfStore.partyPicks as pick (pick.cocktail.id)}
				{@const { cocktail, servings } = pick}
				<li
					class="flex flex-wrap items-center justify-between gap-x-box-sm gap-y-text-xs border-t border-line-soft py-box-xs first:border-t-0"
				>
					<a
						href={localizeHref(
							resolve('/(app)/cocktail/[id]', {
								id: cocktail.id,
							}),
						)}
						class="font-semibold text-ty-primary hover:underline">{cocktail.name}</a
					>
					<div class="ml-auto flex items-center gap-text-xs">
						<Stepper
							bind:value={
								() => servings, (value) => shelfStore.setPartyServings(cocktail.id, value)
							}
							min={1}
							label={m.party_servings({
								name: cocktail.name,
							})}
							decreaseLabel={m.cocktail_servings_fewer()}
							increaseLabel={m.cocktail_servings_more()}
							text={m.cocktail_servings_count({
								count: servings,
							})}
						/>
						<button
							type="button"
							aria-label={m.party_remove({
								name: cocktail.name,
							})}
							onclick={() => shelfStore.removePartyPick(cocktail.id)}
							class="flex size-11 items-center justify-center rounded-md text-ty-secondary hover:bg-surface-hover hover:text-ty-primary sm:size-8"
						>
							<X class="size-4" aria-hidden="true" />
						</button>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</div>
