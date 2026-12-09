<script lang="ts">
	import type { OwnCocktail } from '#lib/business/type/own-cocktail.ts';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import OwnCocktailFormSkeleton from '#lib/presentation/component/own-cocktail-form-skeleton.svelte';
	import OwnCocktailForm from '#lib/presentation/component/own-cocktail-form.svelte';

	const shelfStore = getShelfStore();

	function save(entered: Omit<OwnCocktail, 'id'>) {
		const id = shelfStore.addOwnCocktail(entered);

		goto(
			localizeHref(
				resolve('/(app)/cocktail/[id]', {
					id,
				}),
			),
		);
	}
</script>

<svelte:head><title>{m.new_cocktail_title()} — {m.app_name()}</title></svelte:head>

<div class="flex flex-col gap-grid-lg">
	<a
		href={localizeHref(resolve('cocktails'))}
		class="inline-flex min-h-11 items-center gap-text-xs self-start text-sm font-semibold text-ty-secondary hover:text-ty-primary"
	>
		<ArrowLeft class="size-4" aria-hidden="true" />
		<span>{m.cocktail_all()}</span>
	</a>

	<h1 class="text-3xl leading-tight font-bold tracking-tight text-ty-primary sm:text-5xl">
		{m.new_cocktail_title()}
	</h1>

	{#if shelfStore.isLoaded}
		<OwnCocktailForm
			methods={shelfStore.methods}
			units={shelfStore.units}
			getName={(ingredientId) => shelfStore.getName(ingredientId)}
			suggestIngredients={(query, chosenIds) => shelfStore.suggestIngredients(query, chosenIds)}
			canSave={(entered) => shelfStore.canAddOwnCocktail(entered)}
			onSave={save}
		/>
	{:else}
		<OwnCocktailFormSkeleton />
		<p class="sr-only">{m.shelf_loading()}</p>
	{/if}
</div>
