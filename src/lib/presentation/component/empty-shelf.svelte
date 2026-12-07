<script lang="ts">
	import { resolve } from '$app/paths';
	import GlassWater from '@lucide/svelte/icons/glass-water';
	import Plus from '@lucide/svelte/icons/plus';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { Button } from '#lib/presentation/component/ui/button/index.ts';
	import { cn } from '#lib/presentation/utils/index.ts';

	interface Props {
		class?: string;
	}

	let { class: className }: Props = $props();
</script>

<div
	class={cn('flex card-shell flex-col items-start gap-text-sm p-box-lg sm:p-box-2xl', className)}
>
	<div
		aria-hidden="true"
		class="flex size-14 items-center justify-center rounded-xl bg-surface-inset text-brand"
	>
		<GlassWater class="size-7" />
	</div>
	<h2 class="text-xl font-semibold text-ty-primary">{m.cocktails_empty_title()}</h2>
	<p class="max-w-prose leading-relaxed">{m.cocktails_empty_body()}</p>
	<Button href={localizeHref(resolve('shelf'))} class="mt-text-2xs h-11 px-box-md">
		<Plus aria-hidden="true" />
		{m.cocktails_stock()}
	</Button>
</div>
