<script lang="ts">
	import type { GlassShape } from '#lib/business/model/glass-shape.ts';
	import type { LiquidColor } from '#lib/business/model/liquid-color.ts';
	import type { Cocktail } from '#lib/business/type/catalogue.ts';
	import GlassWater from '@lucide/svelte/icons/glass-water';
	import GlassDrawing from '#lib/presentation/component/glass-drawing.svelte';
	import { cn } from '#lib/presentation/utils/index.ts';

	interface Props {
		photo: Cocktail['photo'];
		glassShape: GlassShape | null;
		liquidColor: LiquidColor | null;
		iconClass: string;
		glassClass: string;
		class?: string;
	}

	let { photo, glassShape, liquidColor, iconClass, glassClass, class: className }: Props = $props();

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
		{#if glassShape === null}
			<GlassWater class={iconClass} />
		{:else}
			<GlassDrawing shape={glassShape} {liquidColor} class={glassClass} />
		{/if}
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
