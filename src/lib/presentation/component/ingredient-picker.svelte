<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import * as m from '#lib/paraglide/messages.js';
	import { cn } from '#lib/presentation/utils/index.ts';

	type Suggestion = {
		id: string;
		hasVariants: boolean;
	};

	interface Props {
		label: string;
		suggest: (query: string) => Suggestion[];
		getName: (ingredientId: string) => string;
		onPick: (ingredientId: string) => void;
		isDisabled?: boolean;
		class?: string;
	}

	let { label, suggest, getName, onPick, isDisabled = false, class: className }: Props = $props();

	const inputId = $props.id();
	let query = $state('');
	const suggestions = $derived(suggest(query));

	function pick(ingredientId: string) {
		onPick(ingredientId);
		query = '';
	}

	function onKeydown(event: KeyboardEvent) {
		const first = suggestions.at(0);

		if (event.key === 'Enter' && first !== undefined) pick(first.id);
	}
</script>

<div class={cn('relative', className)}>
	<label for={inputId} class="sr-only">{label}</label>
	<input
		id={inputId}
		type="text"
		autocomplete="off"
		placeholder={m.cocktails_filter_add()}
		disabled={isDisabled}
		bind:value={query}
		onkeydown={onKeydown}
		class="field-input mt-0 min-h-11 border-dashed pl-box-2xl lg:min-h-9"
	/>
	<Plus class="field-icon" aria-hidden="true" />
	{#if suggestions.length > 0}
		<div
			class="absolute inset-x-0 top-full z-30 mt-text-3xs flex flex-col rounded-lg border bg-popover p-text-3xs shadow-card"
		>
			{#each suggestions as suggestion, index (suggestion.id)}
				<!-- The first is what Enter adds. -->
				<button
					type="button"
					onclick={() => pick(suggestion.id)}
					class={cn(
						'flex min-h-11 items-center justify-between gap-text-sm rounded-md px-text-sm text-left text-sm text-ty-primary hover:bg-surface-hover lg:min-h-9',
						index === 0 && 'bg-control hover:bg-control-hover',
					)}
				>
					<span>{getName(suggestion.id)}</span>
					{#if suggestion.hasVariants}
						<span class="text-xs text-ty-silent">{m.cocktails_filter_variants()}</span>
					{/if}
				</button>
			{/each}
		</div>
	{/if}
</div>
