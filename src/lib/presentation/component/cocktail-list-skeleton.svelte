<script lang="ts">
	import { cn } from '#lib/presentation/utils/index.ts';

	interface Props {
		class?: string;
	}

	let { class: className }: Props = $props();
</script>

<div aria-hidden="true" class={cn('flex flex-col gap-grid-sm', className)}>
	<span class="skeleton-block h-6 w-40"></span>
	<div class="card-grid">
		{#each [1, 2, 3] as card (card)}
			<div class="flex card-shell gap-box-sm rounded-xl p-box-sm">
				<span class="skeleton-block h-24 w-18 shrink-0"></span>
				<div class="flex flex-1 flex-col gap-text-sm">
					<span class="skeleton-block h-4 w-32"></span>
					<span class="skeleton-block h-3 w-20"></span>
				</div>
			</div>
		{/each}
	</div>
</div>
