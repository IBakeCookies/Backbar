<script lang="ts">
	import type { Cocktail } from '#lib/business/type/catalogue.ts';
	import GlassWater from '@lucide/svelte/icons/glass-water';
	import { cn } from '#lib/presentation/utils/index.ts';

	interface Props {
		photo: Cocktail['photo'];
		iconClass: string;
		class?: string;
	}

	let { photo, iconClass, class: className }: Props = $props();

	// A photo that cannot load shows the glass instead of a broken image.
	let failedUrl = $state<string>();
</script>

<div
	aria-hidden="true"
	class={cn(
		'flex items-center justify-center overflow-hidden bg-surface-inset text-ty-ghost',
		className,
	)}
>
	{#if photo === null || photo.url === failedUrl}
		<GlassWater class={iconClass} />
	{:else}
		<img
			src={photo.url}
			alt=""
			loading="lazy"
			onerror={() => (failedUrl = photo.url)}
			class="size-full object-cover"
		/>
	{/if}
</div>
