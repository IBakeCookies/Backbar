<script lang="ts">
	import type { ShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import type { TranslatableName } from '#lib/business/type/catalogue.ts';
	import type { OwnCocktail } from '#lib/business/type/own-cocktail.ts';
	import { flushSync } from 'svelte';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import X from '@lucide/svelte/icons/x';
	import * as m from '#lib/paraglide/messages.js';
	import SuggestionPicker from '#lib/presentation/component/suggestion-picker.svelte';
	import { Button } from '#lib/presentation/component/ui/button/index.ts';
	import { onFirstClick } from '#lib/presentation/utils/double-click.ts';
	import { cn } from '#lib/presentation/utils/index.ts';
	import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';

	type Entered = Omit<OwnCocktail, 'id'>;

	type DraftLine = {
		ingredientId: string;
		amount: number | null;
		unitIndex: number;
		isOptional: boolean;
	};

	interface Props {
		methods: TranslatableName[];
		units: TranslatableName[];
		getName: (ingredientId: string) => TranslatableName;
		suggestIngredients: ShelfStore['suggestIngredients'];
		canSave: (entered: Entered) => boolean;
		onSave: (entered: Entered) => void;
		seed?: Entered;
		class?: string;
	}

	let {
		methods,
		units,
		getName,
		suggestIngredients,
		canSave,
		onSave,
		seed,
		class: className,
	}: Props = $props();

	const id = $props.id();

	// A word the catalogue never uses is -1: its select opens blank and Save waits for a pick.
	function findIndex(names: TranslatableName[], name: TranslatableName) {
		return names.findIndex((candidate) => candidate.en === name.en);
	}

	// Copied at mount (presentation/AGENTS.md, a seeded editor). Methods and units come most used
	// first, so index 0 picks Shake and ml.
	// svelte-ignore state_referenced_locally
	const draft = $state({
		name: seed?.name ?? '',
		methodIndex: seed ? findIndex(methods, seed.method) : 0,
		lines:
			seed?.lines.map((line): DraftLine => ({
				ingredientId: line.ingredientId,
				amount: line.amount,
				unitIndex: findIndex(units, line.unit),
				isOptional: line.isOptional,
			})) ?? [],
		instructions: seed?.instructions ?? '',
	});

	// A second click before the page changes would save it twice.
	let isSaving = $state(false);

	// What Save keeps: an empty amount reads as 0, which no line may have.
	const entered = $derived({
		name: draft.name.trim(),
		method: methods[draft.methodIndex],
		instructions: draft.instructions,
		lines: draft.lines.map((line) => ({
			ingredientId: line.ingredientId,
			amount: line.amount ?? 0,
			unit: units[line.unitIndex],
			isOptional: line.isOptional,
		})),
	});

	function getIngredientName(ingredientId: string) {
		return localizeName(getName(ingredientId));
	}

	function addLine(ingredientId: string) {
		draft.lines.push({
			ingredientId,
			amount: null,
			unitIndex: 0,
			isOptional: false,
		});
	}

	// Rows are keyed by position: a hand-edited bar file can name one bottle twice, and Remove keeps
	// focus in a row that stays. So a moved line's buttons are the ones at its new index.
	const moveUpButtons: HTMLButtonElement[] = [];
	const moveDownButtons: HTMLButtonElement[] = [];

	function moveLine(from: number, to: number) {
		[draft.lines[from], draft.lines[to]] = [draft.lines[to], draft.lines[from]];
	}

	// aria-disabled, not disabled, at the ends: a disabled button drops focus.
	function onMoveClick(from: number, to: number, buttons: HTMLButtonElement[]) {
		if (to < 0 || to >= draft.lines.length) return;

		moveLine(from, to);
		// Relabelled before focus lands, so a screen reader reads the moved line's name.
		flushSync();
		buttons[to].focus();
	}

	function save() {
		isSaving = true;
		onSave(entered);
	}
</script>

<div class={cn('flex max-w-2xl card-shell flex-col gap-box-md rounded-xl p-box-md', className)}>
	<div>
		<label for="{id}-name" class="text-sm font-semibold text-ty-primary">
			{m.new_cocktail_name()}
		</label>
		<input
			id="{id}-name"
			type="text"
			autocomplete="off"
			bind:value={draft.name}
			class="field-input min-h-11"
		/>
	</div>

	<div>
		<label for="{id}-method" class="text-sm font-semibold text-ty-primary">
			{m.cocktail_method()}
		</label>
		<select id="{id}-method" bind:value={draft.methodIndex} class="field-input min-h-11">
			{#each methods as method, index (method.en)}
				<option value={index}>{localizeName(method)}</option>
			{/each}
		</select>
	</div>

	<section aria-labelledby="{id}-ingredients" class="flex flex-col gap-text-sm">
		<h2 id="{id}-ingredients" class="text-sm font-semibold text-ty-primary">
			{m.cocktail_ingredients()}
		</h2>
		{#if draft.lines.length > 0}
			<ul>
				{#each draft.lines as line, index (index)}
					{@const ingredientName = getIngredientName(line.ingredientId)}
					<li class="flex flex-wrap items-center gap-text-sm border-t border-line-soft py-box-xs">
						<span class="min-w-0 flex-[1_1_10rem] font-semibold text-ty-primary">
							{ingredientName}
						</span>
						<input
							id="{id}-amount-{index}"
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
							id="{id}-unit-{index}"
							aria-label={m.new_cocktail_unit({
								name: ingredientName,
							})}
							bind:value={line.unitIndex}
							class="field-input mt-0 min-h-11 w-auto lg:min-h-9"
						>
							{#each units as unit, unitIndex (unit.en)}
								<option value={unitIndex}>{localizeName(unit)}</option>
							{/each}
						</select>
						<label class="flex min-h-11 items-center gap-text-xs text-sm lg:min-h-9">
							<input
								id="{id}-optional-{index}"
								type="checkbox"
								aria-label={m.new_cocktail_is_optional({
									name: ingredientName,
								})}
								bind:checked={line.isOptional}
								class="size-4 shrink-0 appearance-auto accent-brand"
							/>
							<span>{m.new_cocktail_optional()}</span>
						</label>
						<div class="ml-auto flex shrink-0 items-center">
							<button
								type="button"
								aria-label={m.new_cocktail_move_up({
									name: ingredientName,
								})}
								aria-disabled={index === 0}
								bind:this={moveUpButtons[index]}
								onclick={() => onMoveClick(index, index - 1, moveUpButtons)}
								class="icon-action"
							>
								<ArrowUp class="size-4" aria-hidden="true" />
							</button>
							<button
								type="button"
								aria-label={m.new_cocktail_move_down({
									name: ingredientName,
								})}
								aria-disabled={index === draft.lines.length - 1}
								bind:this={moveDownButtons[index]}
								onclick={() => onMoveClick(index, index + 1, moveDownButtons)}
								class="icon-action"
							>
								<ArrowDown class="size-4" aria-hidden="true" />
							</button>
							<button
								type="button"
								aria-label={m.new_cocktail_remove({
									name: ingredientName,
								})}
								onclick={onFirstClick(() => draft.lines.splice(index, 1))}
								class="icon-action"
							>
								<X class="size-4" aria-hidden="true" />
							</button>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
		<SuggestionPicker
			label={m.new_cocktail_add_ingredient()}
			placeholder={m.cocktails_filter_add()}
			suggest={(query) =>
				suggestIngredients(
					query,
					draft.lines.map((line) => line.ingredientId),
				)}
			getName={getIngredientName}
			onPick={addLine}
		/>
	</section>

	<div>
		<label for="{id}-instructions" class="text-sm font-semibold text-ty-primary">
			{m.cocktail_instructions()}
		</label>
		<textarea
			id="{id}-instructions"
			rows="4"
			bind:value={draft.instructions}
			class="field-input leading-relaxed"></textarea>
	</div>

	<Button onclick={save} disabled={isSaving || !canSave(entered)} class="h-11 self-start px-box-md">
		{m.new_cocktail_save()}
	</Button>
</div>
