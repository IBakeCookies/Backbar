<script lang="ts">
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Search from '@lucide/svelte/icons/search';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import SeoHead from '#lib/presentation/component/seo-head.svelte';
	import ShelfHeader from '#lib/presentation/component/shelf-header.svelte';
	import { onFirstClick } from '#lib/presentation/utils/double-click.ts';
	import { cn } from '#lib/presentation/utils/index.ts';
	import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';
	import { getShelfGroupName } from '#lib/presentation/utils/shelf-group.ts';

	const shelfStore = getShelfStore();

	let query = $state('');

	const groups = $derived(shelfStore.filterGroups(query));
	const firstMatchId = $derived(shelfStore.findFirstMatch(query));

	/** A group card's heading id, which its chip links to. */
	const groupAnchor = (groupId: string | null) => `shelf-group-${groupId ?? 'other'}`;

	function onFilterKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter' && shelfStore.tickFirstMatch(query)) query = '';
	}
</script>

<SeoHead title="{m.nav_shelf()} — {m.app_name()}" description={m.shelf_description()} />

<div class="flex flex-col gap-grid-lg">
	<div>
		<ShelfHeader
			isLoaded={shelfStore.isLoaded}
			bottleCount={shelfStore.bottleCount}
			readyCount={shelfStore.readyCount}
			oneAwayCount={shelfStore.oneAwayCount}
		/>
		<p class="mt-text-sm text-sm leading-relaxed lg:hidden">{m.shelf_rule()}</p>
	</div>

	<!-- Floats a hair under the nav (123px tall below md, 73px from md). -->
	<div
		class="sticky top-33 z-10 rounded-xl border border-line-soft bg-surface-float px-box-sm pt-box-sm pb-box-xs backdrop-blur md:top-20 lg:flex lg:items-start lg:gap-grid-xl"
	>
		<div class="max-w-md lg:w-md lg:shrink-0">
			<label class="relative block">
				<span class="sr-only">{m.shelf_filter()}</span>
				<!-- Disabled until the list loads, so Enter always has rows to tick. -->
				<input
					id="shelf-filter"
					type="text"
					autocomplete="off"
					placeholder={m.shelf_filter()}
					disabled={!shelfStore.isLoaded}
					bind:value={query}
					onkeydown={onFilterKeydown}
					class="field-input mt-0 min-h-11 pl-box-2xl backdrop-blur"
				/>
				<Search class="field-icon" aria-hidden="true" />
			</label>
			<!-- Always one line tall, so the list does not jump as the hint comes and goes. -->
			<p class="mt-text-2xs min-h-4 truncate text-xs text-ty-silent">
				{#if query.trim() === ''}
					{m.shelf_filter_hint()}
				{:else if firstMatchId !== undefined}
					{m.shelf_filter_pick({
						name: localizeName(shelfStore.getName(firstMatchId)),
					})}
				{/if}
			</p>
		</div>
		<p class="hidden max-w-xl pt-text-xs text-sm leading-relaxed lg:block">{m.shelf_rule()}</p>
		<nav
			aria-label={m.shelf_groups()}
			class="nice-scrollbar -mx-box-sm flex min-h-11 gap-text-xs overflow-x-auto px-box-sm sm:hidden"
		>
			{#each groups as group (group.id)}
				{@const { ownedCount, tickableCount } = shelfStore.countGroup(group.id)}
				<a href="#{groupAnchor(group.id)}" class="flex min-h-11 shrink-0 items-center">
					<span
						class={cn(
							'flex items-center gap-text-2xs rounded-lg border px-box-xs py-text-2xs text-sm font-medium whitespace-nowrap text-ty-primary',
							ownedCount > 0 ? 'border-brand-tint bg-brand-wash' : 'bg-control',
						)}
					>
						{getShelfGroupName(shelfStore, group.id)}
						<span class="text-ty-silent tabular-nums">{ownedCount}/{tickableCount}</span>
					</span>
				</a>
			{/each}
		</nav>
	</div>

	<div class="columns-3xs gap-x-grid-md">
		{#if shelfStore.isLoaded}
			{#each groups as group (group.id)}
				{@const headingId = groupAnchor(group.id)}
				{@const { ownedCount, tickableCount } = shelfStore.countGroup(group.id)}
				<section
					aria-labelledby={headingId}
					class="mb-grid-md card-shell break-inside-avoid rounded-xl p-box-sm"
				>
					<!-- The margin clears the sticky nav, filter and chips after a chip's jump. -->
					<h2
						id={headingId}
						class="flex scroll-mt-68 justify-between gap-grid-xs text-xs font-bold tracking-wide uppercase"
					>
						<span>
							{getShelfGroupName(shelfStore, group.id)}
						</span>
						<span class="tabular-nums">
							{m.shelf_group_count({
								ownedCount,
								tickableCount,
							})}
						</span>
					</h2>
					<!-- Right-aligned over an unticked row's count: the label's padding plus the link's width. -->
					<p class="mt-text-2xs mr-11 px-text-2xs text-right text-2xs text-ty-silent sm:mr-8">
						{m.shelf_recipes()}
					</p>
					<ul>
						{#each group.rows as row (row.id)}
							{@const name = localizeName(shelfStore.getName(row.id))}
							{@const isOwned = !row.isHeading && shelfStore.has(row.id)}
							<li
								class={cn(
									'flex items-center rounded-md',
									row.isFamilyStart && 'border-t border-line-soft first:border-t-0',
									isOwned && 'bg-brand-wash',
								)}
							>
								{#if row.isHeading}
									<span
										class="flex min-h-8 min-w-0 items-center px-text-2xs text-sm wrap-break-word hyphens-auto text-ty-silent"
									>
										{name}
									</span>
								{:else}
									<label
										class={cn(
											'flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-text-xs rounded-md px-text-2xs text-sm sm:min-h-8',
											!isOwned && 'hover:bg-surface-hover',
										)}
									>
										<input
											id="shelf-{row.id}"
											type="checkbox"
											checked={isOwned}
											onchange={() => shelfStore.toggle(row.id)}
											class="size-4 shrink-0 scroll-mt-68 appearance-auto accent-brand"
										/>
										<span
											class={cn(
												'min-w-0 wrap-break-word hyphens-auto text-ty-primary',
												isOwned && 'font-semibold',
											)}
										>
											{name}
										</span>
										<span class="ml-auto shrink-0 pl-text-xs text-xs text-ty-silent tabular-nums">
											{row.lineCount}
										</span>
									</label>
									<!-- The button and the arrow sit beside the label, not in it, so the checkbox's name stays the bottle's. -->
									{#if isOwned}
										{@const isRunningLow = shelfStore.isRunningLow(row.id)}
										<button
											type="button"
											aria-pressed={isRunningLow}
											aria-label={m.shelf_running_low_label({
												name,
											})}
											onclick={onFirstClick(() => shelfStore.toggleRunningLow(row.id))}
											class="flex min-h-11 shrink-0 scroll-mt-68 items-center rounded-md px-text-3xs hover:bg-surface-hover sm:min-h-8"
										>
											<span
												class={cn(
													'label-badge',
													isRunningLow
														? 'border-warning-tint bg-warning-wash text-warning-strong'
														: 'text-ty-secondary',
												)}
											>
												{m.shelf_running_low()}
											</span>
										</button>
									{/if}
									<a
										href={localizeHref(
											resolve('/(app)/ingredient/[id]', {
												id: row.id,
											}),
										)}
										aria-label={name}
										class="flex size-11 shrink-0 scroll-mt-68 items-center justify-center rounded-md text-ty-silent hover:bg-surface-hover hover:text-ty-primary sm:size-8"
									>
										<ChevronRight class="size-4" aria-hidden="true" />
									</a>
								{/if}
							</li>
						{/each}
					</ul>
				</section>
			{:else}
				<p class="text-sm text-ty-silent">{m.shelf_no_match()}</p>
			{/each}
		{:else}
			{#each [1, 2, 3] as card (card)}
				<div
					aria-hidden="true"
					class="mb-grid-md flex card-shell break-inside-avoid flex-col gap-text-sm rounded-xl p-box-sm"
				>
					<span class="skeleton-block h-3 w-24"></span>
					{#each [1, 2, 3, 4, 5, 6] as row (row)}
						<span class="skeleton-block h-4 w-full"></span>
					{/each}
				</div>
			{/each}
		{/if}
	</div>
</div>
