<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import * as Tabs from '#lib/presentation/component/ui/tabs/index.ts';
	import TabsRoot from './tabs.svelte';

	const { Story } = defineMeta({
		title: 'UI/Tabs',
		component: TabsRoot,
		tags: ['autodocs'],
	});

	// <Story name="Line"> — variant="line" swaps the filled pill for an underline on the active
	// trigger
</script>

<Story name="Default" asChild>
	<Tabs.Root value="ready" class="max-w-md">
		<Tabs.List>
			<Tabs.Trigger value="ready">Ready now</Tabs.Trigger>
			<Tabs.Trigger value="missing">Missing one</Tabs.Trigger>
			<Tabs.Trigger value="two">Missing two</Tabs.Trigger>
		</Tabs.List>
		<Tabs.Content value="ready" class="text-sm text-ty-secondary">
			5 cocktails are ready to mix.
		</Tabs.Content>
		<Tabs.Content value="missing" class="text-sm text-ty-secondary">
			12 cocktails need one more bottle.
		</Tabs.Content>
		<Tabs.Content value="two" class="text-sm text-ty-secondary"
			>30 cocktails need two more bottles.</Tabs.Content
		>
	</Tabs.Root>
</Story>

<Story name="Line" asChild>
	<Tabs.Root value="missing" class="max-w-md">
		<Tabs.List variant="line">
			<Tabs.Trigger value="ready">Ready now</Tabs.Trigger>
			<Tabs.Trigger value="missing">Missing one</Tabs.Trigger>
		</Tabs.List>
		<Tabs.Content value="ready" class="text-sm text-ty-secondary">Ready panel.</Tabs.Content>
		<Tabs.Content value="missing" class="text-sm text-ty-secondary">Missing-one panel.</Tabs.Content
		>
	</Tabs.Root>
</Story>

<Story name="Vertical" asChild>
	<Tabs.Root value="ready" orientation="vertical" class="max-w-md">
		<Tabs.List>
			<Tabs.Trigger value="ready">Ready now</Tabs.Trigger>
			<Tabs.Trigger value="missing">Missing one</Tabs.Trigger>
		</Tabs.List>
		<Tabs.Content value="ready" class="text-sm text-ty-secondary">Ready panel.</Tabs.Content>
		<Tabs.Content value="missing" class="text-sm text-ty-secondary">Missing-one panel.</Tabs.Content
		>
	</Tabs.Root>
</Story>
