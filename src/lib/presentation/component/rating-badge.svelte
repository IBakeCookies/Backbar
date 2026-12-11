<script lang="ts">
	import type { Rating } from '#lib/business/type/rating.ts';
	import ThumbsDown from '@lucide/svelte/icons/thumbs-down';
	import ThumbsUp from '@lucide/svelte/icons/thumbs-up';
	import * as m from '#lib/paraglide/messages.js';
	import { cn } from '#lib/presentation/utils/index.ts';

	interface Props {
		rating: Rating;
		class?: string;
	}

	let { rating, class: className }: Props = $props();

	const isLiked = $derived(rating === 'like');
	const Icon = $derived(isLiked ? ThumbsUp : ThumbsDown);
</script>

<!-- inline-block: preflight's block svg would break the line it sits in. -->
<Icon
	role="img"
	aria-label={isLiked ? m.cocktails_liked() : m.cocktails_disliked()}
	class={cn(
		'inline-block size-4 shrink-0 self-center',
		isLiked ? 'text-brand' : 'text-danger',
		className,
	)}
/>
