<script lang="ts">
	import type { LayoutProps } from './$types';
	import Palette from '@lucide/svelte/icons/palette';
	import Dices from '@lucide/svelte/icons/dices';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import * as m from '#lib/paraglide/messages.js';
	import { CATALOGUE_SOURCE_URL } from '#lib/business/catalogue-source.ts';
	import type { ThemeName } from '#lib/business/model/theme.ts';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import { getThemeStore } from '#lib/business/store/theme-store.svelte.ts';
	import Nav from '#lib/presentation/component/nav.svelte';
	import * as DropdownMenu from '#lib/presentation/component/ui/dropdown-menu/index.ts';
	import { Toaster } from '#lib/presentation/component/ui/sonner/index.ts';

	let { children }: LayoutProps = $props();

	const themeStore = getThemeStore();
	const shelfStore = getShelfStore();
</script>

<div class="flex min-h-screen flex-col text-ty-secondary antialiased">
	<Nav bottleCount={shelfStore.bottleCount}>
		{#snippet actions()}
			<DropdownMenu.Root>
				<DropdownMenu.Trigger aria-label={m.nav_switch_theme()}>
					<Palette class="h-4 w-4 shrink-0" />
					<span class="hidden md:inline">{themeStore.label}</span>
				</DropdownMenu.Trigger>
				<DropdownMenu.Content
					align="end"
					class="nice-scrollbar max-h-[min(80vh,40rem)] w-max min-w-40 overflow-y-auto"
				>
					<DropdownMenu.RadioGroup
						value={themeStore.theme}
						onValueChange={(v) => themeStore.switchTheme(v as ThemeName)}
					>
						{#each themeStore.themes as theme (theme.name)}
							<DropdownMenu.RadioItem value={theme.name} class="cursor-pointer gap-grid-xs">
								<!-- theme classes scope that theme's CSS vars to the swatch,
								     so the slices always match themes.css -->
								<span
									class="{theme.css.join(
										' ',
									)} flex h-6 w-2 shrink-0 flex-col overflow-hidden rounded border border-line-strong"
									aria-hidden="true"
								>
									<span class="h-full" style="background: var(--surface-page)"></span>
									<span class="h-full" style="background: var(--primary)"></span>
									<span class="h-full" style="background: var(--brand)"></span>
								</span>

								{theme.label}
							</DropdownMenu.RadioItem>
						{/each}
					</DropdownMenu.RadioGroup>
					<DropdownMenu.Separator />
					<!-- stays open so the new arrangement can be judged and rerolled -->
					<DropdownMenu.Item
						class="cursor-pointer gap-grid-xs"
						closeOnSelect={false}
						onclick={() => themeStore.rerollScenery()}
					>
						<Dices class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
						{m.theme_reroll_scenery()}
					</DropdownMenu.Item>
					<DropdownMenu.Item
						class="cursor-pointer gap-grid-xs"
						closeOnSelect={false}
						onclick={() => themeStore.toggleSceneryMotion()}
					>
						{#if themeStore.sceneryPaused}
							<Play class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
							{m.theme_resume_animations()}
						{:else}
							<Pause class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
							{m.theme_pause_animations()}
						{/if}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		{/snippet}
	</Nav>
	<main class="page-column flex flex-1 flex-col py-page">
		{@render children()}
	</main>
	<!-- Outside <main>, so it is the page's contentinfo. -->
	<footer class="page-column pb-page text-xs text-ty-silent">
		<a href={CATALOGUE_SOURCE_URL} class="hover:text-ty-primary hover:underline">
			{m.footer_credit()}
		</a>
	</footer>
</div>
<Toaster containerAriaLabel={m.toast_region_label()} />
