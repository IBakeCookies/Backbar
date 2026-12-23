<script lang="ts">
	import * as m from '#lib/paraglide/messages.js';
	import { Button } from '#lib/presentation/component/ui/button/index.ts';
	import * as Dialog from '#lib/presentation/component/ui/dialog/index.ts';
	import { onFirstClick } from '#lib/presentation/utils/double-click.ts';
	import { cn } from '#lib/presentation/utils/index.ts';
	import { keepScreenOn } from '#lib/presentation/utils/wake-lock.ts';

	interface Row {
		name: string;
		amount: string;
		/** Reads under the name. */
		detail?: string;
		isMissing: boolean;
	}

	interface Props {
		name: string;
		steps: string[];
		/** Unset, the steps are in the page's language. */
		stepLanguage?: string;
		rows: Row[];
		garnish: string | null;
		servings: number;
		onMade: () => void;
		class?: string;
	}

	let {
		name,
		steps,
		stepLanguage,
		rows,
		garnish,
		servings,
		onMade,
		class: className,
	}: Props = $props();

	let stepIndex = $state(0);

	$effect(keepScreenOn);
</script>

<!-- Fills a `Dialog.Content`, whose ✕ sits over the title's end. -->
<div class={cn('mx-auto flex h-full w-full max-w-2xl flex-col', className)}>
	<div class="border-b border-line-soft px-box-md py-box-sm">
		<Dialog.Title class="pr-box-2xl text-lg tracking-tight text-ty-primary normal-case">
			{name}
		</Dialog.Title>
		<p class="mt-text-2xs flex justify-between gap-text-md text-ty-secondary tabular-nums">
			<span>
				{m.cocktail_mixing_step({
					step: stepIndex + 1,
					total: steps.length,
				})}
			</span>
			<span>
				{m.cocktail_servings_count({
					count: servings,
				})}
			</span>
		</p>
	</div>
	<!-- Keyed, so a step opens at its top however far the last one was scrolled. -->
	{#key stepIndex}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div tabindex="0" class="nice-scrollbar min-h-0 flex-1 overflow-y-auto px-box-md py-box-lg">
			<p lang={stepLanguage} class="text-2xl leading-snug text-ty-primary sm:text-3xl">
				{steps[stepIndex]}
			</p>
			<ul class="mt-box-xl">
				<!-- By index: a recipe can name one ingredient twice. -->
				{#each rows as row, index (index)}
					<li class="border-t border-line-soft py-box-xs">
						<div class="flex items-baseline justify-between gap-text-md text-lg text-ty-primary">
							<span class="font-semibold">{row.name}</span>
							<span class="shrink-0 tabular-nums">{row.amount}</span>
						</div>
						{#if row.detail}
							<p
								class={cn(
									'mt-text-3xs text-sm',
									row.isMissing ? 'font-semibold text-warning-strong' : 'text-ty-silent',
								)}
							>
								{row.detail}
							</p>
						{/if}
					</li>
				{/each}
			</ul>
			{#if garnish}
				<p class="border-t border-line-soft pt-box-xs leading-relaxed">
					<strong class="font-semibold text-ty-primary">{m.cocktail_garnish()}</strong>
					<span lang="en" class="text-ty-secondary">{garnish}</span>
				</p>
			{/if}
		</div>
	{/key}
	<!-- Uneven, so the German I made it fits a 320px phone in a monospace theme. -->
	<div class="grid grid-cols-[1fr_2fr] gap-text-sm border-t border-line-soft px-box-md py-box-sm">
		<Button
			variant="outline"
			class="h-14 text-lg"
			disabled={stepIndex === 0}
			onclick={() => stepIndex--}
		>
			{m.common_back()}
		</Button>
		{#if stepIndex < steps.length - 1}
			<Button class="h-14 text-lg" onclick={() => stepIndex++}>
				{m.common_next()}
			</Button>
		{:else}
			<Button class="h-14 text-lg" onclick={onFirstClick(onMade)}>
				{m.cocktail_made()}
			</Button>
		{/if}
	</div>
</div>
