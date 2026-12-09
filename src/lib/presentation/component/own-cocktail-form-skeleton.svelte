<script lang="ts">
	import { cn } from '#lib/presentation/utils/index.ts';

	interface Props {
		class?: string;
	}

	let { class: className }: Props = $props();
</script>

<div
	aria-hidden="true"
	class={cn('flex max-w-2xl card-shell flex-col gap-box-md rounded-xl p-box-md', className)}
>
	{#each [1, 2, 3, 4] as field (field)}
		<span class="skeleton-block h-11 w-full"></span>
	{/each}
</div>
