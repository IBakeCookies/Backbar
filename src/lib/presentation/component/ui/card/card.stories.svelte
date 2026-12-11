<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { Button } from '#lib/presentation/component/ui/button/index.ts';
	import * as Card from '#lib/presentation/component/ui/card/index.ts';
	import CardRoot from './card.svelte';

	const { Story } = defineMeta({
		title: 'UI/Card',
		component: CardRoot,
		tags: ['autodocs'],
		args: {
			size: 'default',
		},
		argTypes: {
			size: {
				control: 'inline-radio',
				options: ['default', 'sm'],
			},
		},
	});

	// <Story name="Compact"> — size="sm" tightens --card-spacing, which every slot reads
</script>

<Story name="Full" asChild>
	<Card.Root class="max-w-sm">
		<Card.Header class="border-b">
			<Card.Title>Party list</Card.Title>
			<Card.Description>What tonight needs.</Card.Description>
			<Card.Action>
				<Button variant="ghost" size="icon-sm" aria-label="Edit">✎</Button>
			</Card.Action>
		</Card.Header>
		<Card.Content>
			<p class="text-ty-secondary">4 cocktails · 12 servings · 2 bottles missing.</p>
		</Card.Content>
		<Card.Footer class="border-t pt-(--card-spacing)">
			<Button size="sm">Print list</Button>
		</Card.Footer>
	</Card.Root>
</Story>

<Story name="Compact" asChild>
	<Card.Root size="sm" class="max-w-sm">
		<Card.Header>
			<Card.Title>Your taste</Card.Title>
		</Card.Header>
		<Card.Content>
			<p class="text-ty-secondary">From 7 liked cocktails.</p>
		</Card.Content>
	</Card.Root>
</Story>
