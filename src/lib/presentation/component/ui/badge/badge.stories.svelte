<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import Badge, { type BadgeVariant } from './badge.svelte';

	const variants: BadgeVariant[] = [
		'default',
		'secondary',
		'destructive',
		'outline',
		'ghost',
		'link',
	];

	const { Story } = defineMeta({
		title: 'UI/Badge',
		component: Badge,
		tags: ['autodocs'],
		args: {
			variant: 'default',
		},
		argTypes: {
			variant: {
				control: 'select',
				options: variants,
			},
			href: {
				control: 'text',
			},
		},
	});

	// <Story name="Tones"> — A tinted badge: variant for the shape, tokens for the tone
</script>

<Story name="Default">Ready</Story>

<Story name="Variants" asChild>
	<div class="flex flex-wrap items-center gap-grid-sm">
		{#each variants as variant (variant)}
			<Badge {variant}>{variant}</Badge>
		{/each}
	</div>
</Story>

<Story name="Tones" asChild>
	<div class="flex flex-wrap items-center gap-grid-sm">
		<Badge class="bg-success-tint text-success-strong">Ready</Badge>
		<Badge variant="destructive" class="bg-warning-tint text-warning-strong">2 missing</Badge>
		<Badge variant="secondary">Liked</Badge>
	</div>
</Story>

<Story
	name="As link"
	args={{
		href: '/shelf',
		variant: 'outline',
	}}>Shelf</Story
>
