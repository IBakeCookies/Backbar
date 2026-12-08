<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import * as m from '#lib/paraglide/messages.js';
	import { cn } from '#lib/presentation/utils/index.ts';

	interface Props {
		value: string;
		isDisabled: boolean;
		class?: string;
	}

	let { value = $bindable(), isDisabled, class: className }: Props = $props();
</script>

<div class={cn('relative', className)}>
	<label for="cocktail-search" class="sr-only">{m.cocktails_search()}</label>
	<input
		id="cocktail-search"
		type="search"
		autocomplete="off"
		placeholder={m.cocktails_search()}
		disabled={isDisabled}
		bind:value
		class="field-input mt-0 min-h-11 pr-box-2xl pl-box-2xl backdrop-blur [&::-webkit-search-cancel-button]:appearance-none"
	/>
	<Search class="field-icon" aria-hidden="true" />
	{#if value}
		<button
			type="button"
			aria-label={m.cocktails_clear_search()}
			disabled={isDisabled}
			onclick={() => (value = '')}
			class="absolute top-0 right-0 flex size-11 items-center justify-center rounded-lg text-ty-secondary hover:text-ty-primary"
		>
			<X class="size-4" aria-hidden="true" />
		</button>
	{/if}
</div>
