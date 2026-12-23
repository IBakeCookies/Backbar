<script lang="ts">
	import type { PageProps } from './$types';
	import type { OwnCocktail } from '#lib/business/type/own-cocktail.ts';
	import { beforeNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import OwnCocktailFormSkeleton from '#lib/presentation/component/own-cocktail-form-skeleton.svelte';
	import OwnCocktailForm from '#lib/presentation/component/own-cocktail-form.svelte';
	import { leavePage } from '#lib/presentation/utils/history.ts';

	let { params }: PageProps = $props();

	const shelfStore = getShelfStore();
	const ownCocktail = $derived(shelfStore.getOwnCocktail(params.id));

	const cocktailHref = $derived(
		localizeHref(
			resolve('/(app)/cocktail/[id]', {
				id: params.id,
			}),
		),
	);

	// Never left behind the cocktail's page, or Back would open the form of a cocktail deleted since.
	function save(entered: Omit<OwnCocktail, 'id'>) {
		shelfStore.updateOwnCocktail(params.id, entered);
		leavePage(cocktailHref);
	}

	beforeNavigate(({ to, type, cancel }) => {
		if (type !== 'link' || to?.url.pathname !== cocktailHref) return;

		cancel();
		leavePage(cocktailHref);
	});
</script>

<svelte:head><title>{m.edit_cocktail_title()} — {m.app_name()}</title></svelte:head>

<div class="flex flex-col gap-grid-lg">
	<a
		href={cocktailHref}
		class="inline-flex min-h-11 items-center gap-text-xs self-start text-sm font-semibold text-ty-secondary hover:text-ty-primary"
	>
		<ArrowLeft class="size-4" aria-hidden="true" />
		<span>{m.edit_cocktail_back()}</span>
	</a>

	{#if shelfStore.isLoaded && ownCocktail === undefined}
		<div class="flex flex-col gap-text-sm">
			<h1 class="text-2xl font-semibold tracking-tight text-ty-primary sm:text-3xl">
				{m.cocktail_not_found()}
			</h1>
			<p class="leading-relaxed">{m.cocktail_not_found_body()}</p>
		</div>
	{:else}
		<h1 class="text-3xl leading-tight font-bold tracking-tight text-ty-primary sm:text-5xl">
			{m.edit_cocktail_title()}
		</h1>
		{#if ownCocktail === undefined}
			<OwnCocktailFormSkeleton />
			<p class="sr-only">{m.shelf_loading()}</p>
		{:else}
			<!-- Keyed: a history jump between two edit addresses reuses this page. -->
			{#key params.id}
				<OwnCocktailForm
					seed={ownCocktail}
					methods={shelfStore.methods}
					units={shelfStore.units}
					getName={(ingredientId) => shelfStore.getName(ingredientId)}
					suggestIngredients={(query, chosenIds) => shelfStore.suggestIngredients(query, chosenIds)}
					canSave={(entered) => shelfStore.canAddOwnCocktail(entered)}
					onSave={save}
				/>
			{/key}
		{/if}
	{/if}
</div>
