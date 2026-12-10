<script lang="ts">
	import type { Rating } from '#lib/business/type/rating.ts';
	import * as m from '#lib/paraglide/messages.js';
	import { cn } from '#lib/presentation/utils/index.ts';

	interface Props {
		rating: Rating;
		class?: string;
	}

	let { rating, class: className }: Props = $props();
</script>

<span class={cn('label-badge text-ty-secondary', className)}>
	{rating === 'like' ? m.cocktails_liked() : m.cocktails_disliked()}
</span>
