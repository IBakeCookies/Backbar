<script lang="ts">
	import * as m from '#lib/paraglide/messages.js';
	import { cn } from '#lib/presentation/utils/index.ts';

	interface Props {
		missingCount: number;
		class?: string;
	}

	let { missingCount, class: className }: Props = $props();
</script>

<span
	class={cn(
		'shrink-0 rounded-md border px-text-xs py-text-3xs text-xs font-semibold whitespace-nowrap',
		missingCount === 0
			? 'border-success-tint bg-success-wash text-success-strong'
			: 'border-warning-tint bg-warning-wash text-warning-strong',
		className,
	)}
>
	{missingCount === 0
		? m.cocktails_ready_badge()
		: m.cocktails_missing_badge({
				count: missingCount,
			})}
</span>
