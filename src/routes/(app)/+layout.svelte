<script lang="ts">
	import type { LayoutProps } from './$types';
	import type { ThemeName } from '#lib/business/model/theme.ts';
	import { resolve } from '$app/paths';
	import DatabaseBackup from '@lucide/svelte/icons/database-backup';
	import Palette from '@lucide/svelte/icons/palette';
	import Dices from '@lucide/svelte/icons/dices';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { logError } from '#lib/logger.ts';
	import { CATALOGUE_SOURCE_URL } from '#lib/business/catalogue-source.ts';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import { getThemeStore } from '#lib/business/store/theme-store.svelte.ts';
	import Nav from '#lib/presentation/component/nav.svelte';
	import * as DropdownMenu from '#lib/presentation/component/ui/dropdown-menu/index.ts';
	import { Toaster } from '#lib/presentation/component/ui/sonner/index.ts';
	import { downloadFile } from '#lib/presentation/utils/download.ts';
	import { shareLink } from '#lib/presentation/utils/share-link.ts';
	import { dismissUndoToasts, showToast } from '#lib/presentation/utils/toast.ts';

	let { children }: LayoutProps = $props();

	const themeStore = getThemeStore();
	const shelfStore = getShelfStore();

	let barFileInput: HTMLInputElement | undefined = $state();

	async function onBarFileChange(event: Event & { currentTarget: HTMLInputElement }) {
		const [file] = event.currentTarget.files ?? [];
		// Cleared, so picking the same file again is still a change.
		event.currentTarget.value = '';

		if (!file) return;

		if (await shelfStore.importBar(file)) {
			// An Undo still open would change the bar just imported.
			dismissUndoToasts();
			showToast.success(m.toast_bar_imported());
		} else showToast.danger(m.toast_bar_refused());
	}

	function onShareBarClick() {
		const url = location.origin + localizeHref(resolve('')) + shelfStore.writeSharedShelf();

		shareLink(url, () => showToast.success(m.toast_bar_link_copied())).catch((error: unknown) => {
			logError('Failed to share the bar', error);
			showToast.danger(m.toast_bar_link_failed());
		});
	}
</script>

<div class="flex min-h-screen flex-col text-ty-secondary antialiased">
	<Nav bottleCount={shelfStore.bottleCount} class="print:hidden">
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
						onValueChange={(name) => themeStore.switchTheme(name as ThemeName)}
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
						data-repeats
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
			<DropdownMenu.Root>
				<DropdownMenu.Trigger
					size="icon-sm"
					class="relative"
					aria-label={m.nav_bar_backup()}
					aria-describedby={shelfStore.exportReminderCount ? 'unexported-changes' : undefined}
				>
					<DatabaseBackup class="h-4 w-4 shrink-0" />
					{#if shelfStore.exportReminderCount}
						<span class="absolute top-1 right-1 size-2 rounded-full bg-brand" aria-hidden="true"
						></span>
					{/if}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end" class="w-max min-w-40">
					{#if shelfStore.exportReminderCount}
						<DropdownMenu.Label>
							{m.nav_unexported_changes({
								count: shelfStore.exportReminderCount,
							})}
						</DropdownMenu.Label>
						<DropdownMenu.Separator />
					{/if}
					<DropdownMenu.Item
						class="cursor-pointer"
						disabled={!shelfStore.isLoaded}
						onclick={() => downloadFile(shelfStore.exportBar())}
					>
						{m.nav_export_bar()}
					</DropdownMenu.Item>
					<DropdownMenu.Item
						class="cursor-pointer"
						disabled={!shelfStore.isLoaded || shelfStore.isSharedBar}
						onclick={() => barFileInput?.click()}
					>
						{m.nav_import_bar()}
					</DropdownMenu.Item>
					<DropdownMenu.Item
						class="cursor-pointer"
						disabled={!shelfStore.isLoaded}
						onclick={onShareBarClick}
					>
						{m.nav_share_bar()}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
			{#if shelfStore.exportReminderCount}
				<span id="unexported-changes" hidden>
					{m.nav_unexported_changes({
						count: shelfStore.exportReminderCount,
					})}
				</span>
			{/if}
			<!-- Outside the menu's content, which unmounts on select and would take the change with it. -->
			<input
				bind:this={barFileInput}
				id="bar-file"
				type="file"
				accept="application/json,.json"
				class="hidden"
				onchange={onBarFileChange}
			/>
		{/snippet}
	</Nav>
	<main class="page-column flex flex-1 flex-col py-page">
		{#if shelfStore.hasLoadFailed}
			<p
				class="mb-grid-md notice-box border-danger-tint bg-danger-wash text-danger-strong print:hidden"
			>
				{m.nav_load_failed()}
			</p>
		{/if}
		{#if shelfStore.isSharedBar}
			<p
				class="mb-grid-md flex notice-box flex-wrap gap-x-text-xs border-info-tint bg-info-wash text-info-strong print:hidden"
			>
				{m.nav_shared_bar()}
				<!-- A full load, so the store reads the friend's own bar again. -->
				<a
					href={localizeHref(resolve(''))}
					data-sveltekit-reload
					class="font-semibold underline hover:text-ty-primary"
				>
					{m.nav_back_to_my_bar()}
				</a>
			</p>
		{/if}
		{@render children()}
	</main>
	<!-- Outside <main>, so it is the page's contentinfo. -->
	<footer
		class="page-column flex flex-wrap gap-x-grid-md gap-y-text-xs pb-page text-xs text-ty-silent print:hidden"
	>
		<a href={CATALOGUE_SOURCE_URL} class="hover:text-ty-primary hover:underline">
			{m.footer_credit()}
		</a>
		<a href={localizeHref(resolve('contact'))} class="hover:text-ty-primary hover:underline">
			{m.footer_contact()}
		</a>
		<a href={localizeHref(resolve('privacy'))} class="hover:text-ty-primary hover:underline">
			{m.footer_privacy()}
		</a>
	</footer>
</div>
<Toaster containerAriaLabel={m.toast_region_label()} class="print:hidden" />
