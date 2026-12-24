<script lang="ts">
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import { cn } from '#lib/presentation/utils/index.ts';

	interface Props {
		value: number;
		min: number;
		/** Names the group. */
		label: string;
		decreaseLabel: string;
		increaseLabel: string;
		/** What the count reads, between the buttons. */
		text: string;
		class?: string;
	}

	let {
		value = $bindable(),
		min,
		label,
		decreaseLabel,
		increaseLabel,
		text,
		class: className,
	}: Props = $props();
</script>

<div role="group" aria-label={label} class={cn('inline-flex items-center gap-text-2xs', className)}>
	<button
		type="button"
		data-repeats
		aria-label={decreaseLabel}
		disabled={value <= min}
		onclick={() => value--}
		class="flex number-step size-11 items-center justify-center rounded-md sm:size-8"
	>
		<Minus class="size-4" aria-hidden="true" />
	</button>
	<span class="text-sm font-semibold text-ty-primary tabular-nums">{text}</span>
	<button
		type="button"
		data-repeats
		aria-label={increaseLabel}
		onclick={() => value++}
		class="flex number-step size-11 items-center justify-center rounded-md sm:size-8"
	>
		<Plus class="size-4" aria-hidden="true" />
	</button>
</div>
