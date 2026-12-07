<script lang="ts">
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		isLoaded: boolean;
		bottleCount: number;
		readyCount: number;
		oneAwayCount: number;
		class?: string;
	}

	let { isLoaded, bottleCount, readyCount, oneAwayCount, class: className }: Props = $props();
</script>

<div class={className}>
	{#if isLoaded}
		<h1 class="text-2xl font-semibold tracking-tight text-ty-primary sm:text-3xl">
			{bottleCount === 0
				? m.shelf_empty_headline()
				: m.shelf_headline({
						count: readyCount,
					})}
		</h1>
		<p class="mt-text-2xs leading-relaxed">
			{bottleCount === 0
				? m.shelf_empty_subline()
				: m.shelf_subline({
						bottles: m.shelf_bottles({
							count: bottleCount,
						}),
						oneAwayCount,
					})}
		</p>
	{:else}
		<div aria-hidden="true" class="flex flex-col gap-text-sm pt-text-2xs">
			<span class="skeleton-block h-7 w-full max-w-sm"></span>
			<span class="skeleton-block h-3.5 w-full max-w-64"></span>
		</div>
		<p class="sr-only">{m.shelf_loading()}</p>
	{/if}
</div>
