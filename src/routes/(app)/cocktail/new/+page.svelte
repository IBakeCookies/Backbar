<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import X from '@lucide/svelte/icons/x';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import IngredientPicker from '#lib/presentation/component/ingredient-picker.svelte';
	import { Button } from '#lib/presentation/component/ui/button/index.ts';
	import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';

	type DraftLine = {
		ingredientId: string;
		amount: number | null;
		unitIndex: number;
		isOptional: boolean;
	};

	const shelfStore = getShelfStore();

	let name = $state('');
	// Methods and units come most used first, so index 0 picks Shake and ml.
	let methodIndex = $state(0);
	const lines = $state<DraftLine[]>([]);
	let instructions = $state('');

	// A second click before the page changes would add it twice.
	let isSaving = $state(false);

	// What Save adds: an empty amount reads as 0, which no line may have.
	const entered = $derived({
		name: name.trim(),
		method: shelfStore.methods[methodIndex],
		instructions,
		lines: lines.map((line) => ({
			ingredientId: line.ingredientId,
			amount: line.amount ?? 0,
			unit: shelfStore.units[line.unitIndex],
			isOptional: line.isOptional,
		})),
	});

	const canSave = $derived(!isSaving && shelfStore.canAddOwnCocktail(entered));

	function getName(ingredientId: string) {
		return localizeName(shelfStore.getName(ingredientId));
	}

	function addLine(ingredientId: string) {
		lines.push({
			ingredientId,
			amount: null,
			unitIndex: 0,
			isOptional: false,
		});
	}

	function save() {
		isSaving = true;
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
		<div class="flex max-w-2xl card-shell flex-col gap-box-md rounded-xl p-box-md">
			<div>
				<label for="new-cocktail-name" class="text-sm font-semibold text-ty-primary">
					{m.new_cocktail_name()}
				</label>
				<input
					id="new-cocktail-name"
					type="text"
					autocomplete="off"
					bind:value={name}
					class="field-input min-h-11"
				/>
			</div>

			<div>
				<label for="new-cocktail-method" class="text-sm font-semibold text-ty-primary">
					{m.cocktail_method()}
				</label>
				<select id="new-cocktail-method" bind:value={methodIndex} class="field-input min-h-11">
					{#each shelfStore.methods as method, index (method.en)}
						<option value={index}>{localizeName(method)}</option>
					{/each}
				</select>
			</div>

			<section aria-labelledby="new-cocktail-ingredients" class="flex flex-col gap-text-sm">
				<h2 id="new-cocktail-ingredients" class="text-sm font-semibold text-ty-primary">
					{m.cocktail_ingredients()}
				</h2>
				{#if lines.length > 0}
					<ul>
						{#each lines as line, index (line.ingredientId)}
							{@const ingredientName = getName(line.ingredientId)}
							<li
								class="flex flex-wrap items-center gap-text-sm border-t border-line-soft py-box-xs"
							>
								<span class="min-w-0 flex-[1_1_10rem] font-semibold text-ty-primary">
									{ingredientName}
								</span>
								<input
									id="new-cocktail-amount-{line.ingredientId}"
									type="number"
									min="0"
									step="any"
									inputmode="decimal"
									aria-label={m.new_cocktail_amount({
										name: ingredientName,
									})}
									bind:value={line.amount}
									class="field-input mt-0 min-h-11 w-24 lg:min-h-9"
								/>
								<select
									id="new-cocktail-unit-{line.ingredientId}"
									aria-label={m.new_cocktail_unit({
										name: ingredientName,
									})}
									bind:value={line.unitIndex}
									class="field-input mt-0 min-h-11 w-auto lg:min-h-9"
								>
									{#each shelfStore.units as unit, unitIndex (unit.en)}
										<option value={unitIndex}>{localizeName(unit)}</option>
									{/each}
								</select>
								<label class="flex min-h-11 items-center gap-text-xs text-sm lg:min-h-9">
									<input
										id="new-cocktail-optional-{line.ingredientId}"
										type="checkbox"
										aria-label={m.new_cocktail_is_optional({
											name: ingredientName,
										})}
										bind:checked={line.isOptional}
										class="size-4 shrink-0 appearance-auto accent-brand"
									/>
									<span>{m.new_cocktail_optional()}</span>
								</label>
								<button
									type="button"
									aria-label={m.new_cocktail_remove({
										name: ingredientName,
									})}
									onclick={() => lines.splice(index, 1)}
									class="flex size-11 items-center justify-center rounded-md text-ty-secondary hover:text-ty-primary lg:size-9"
								>
									<X class="size-4" aria-hidden="true" />
								</button>
							</li>
						{/each}
					</ul>
				{/if}
				<IngredientPicker
					label={m.new_cocktail_add_ingredient()}
					suggest={(query) =>
						shelfStore.suggestIngredients(
							query,
							lines.map((line) => line.ingredientId),
						)}
					{getName}
					onPick={addLine}
				/>
			</section>

			<div>
				<label for="new-cocktail-instructions" class="text-sm font-semibold text-ty-primary">
					{m.cocktail_instructions()}
				</label>
				<textarea
					id="new-cocktail-instructions"
					rows="4"
					bind:value={instructions}
					class="field-input leading-relaxed"></textarea>
			</div>

			<Button onclick={save} disabled={!canSave} class="h-11 self-start px-box-md">
				{m.new_cocktail_save()}
			</Button>
		</div>
	{:else}
		<div
			aria-hidden="true"
			class="flex max-w-2xl card-shell flex-col gap-box-md rounded-xl p-box-md"
		>
			{#each [1, 2, 3, 4] as field (field)}
				<span class="skeleton-block h-11 w-full"></span>
			{/each}
		</div>
		<p class="sr-only">{m.shelf_loading()}</p>
	{/if}
</div>
