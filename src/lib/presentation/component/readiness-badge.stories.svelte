<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { expect } from 'storybook/test';
	import ReadinessBadge from '#lib/presentation/component/readiness-badge.svelte';

	const { Story } = defineMeta({
		title: 'Cocktail/Readiness Badge',
		component: ReadinessBadge,
		tags: ['autodocs'],
	});
</script>

<Story
	name="Ready"
	args={{
		missingCount: 0,
	}}
	play={async ({ canvas }) => {
		await expect(
			canvas.getByText('Ready', {
				exact: true,
			}),
		).toBeVisible();
	}}
/>

<Story
	name="Missing"
	args={{
		missingCount: 2,
	}}
	play={async ({ canvas }) => {
		await expect(
			canvas.getByText('2 missing', {
				exact: true,
			}),
		).toBeVisible();
	}}
/>
