<script lang="ts">
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Search from '@lucide/svelte/icons/search';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import ShelfHeader from '#lib/presentation/component/shelf-header.svelte';
	import { cn } from '#lib/presentation/utils/index.ts';
	import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';
	import { getShelfGroupName } from '#lib/presentation/utils/shelf-group.ts';

	const shelfStore = getShelfStore();

	let query = $state('');

	const groups = $derived(shelfStore.filterGroups(query));

	function onFilterKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter' && shelfStore.tickFirstMatch(query)) query = '';
	}
</script>

<svelte:head><title>{m.nav_shelf()} — {m.app_name()}</title></svelte:head>

<div class="flex flex-col gap-grid-xl">
	<ShelfHeader
		isLoaded={shelfStore.isLoaded}
		bottleCount={shelfStore.bottleCount}
		readyCount={shelfStore.readyCount}
		oneAwayCount={shelfStore.oneAwayCount}
	/>

	<div class="max-w-md">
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
		<p class="mt-text-2xs text-xs text-ty-silent">{m.shelf_filter_hint()}</p>
		<p class="mt-text-sm text-sm leading-relaxed">{m.shelf_rule()}</p>
	</div>

	<div class="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] items-start gap-grid-md">
		{#if shelfStore.isLoaded}
			{#each groups as group (group.id)}
				{@const headingId = `shelf-group-${group.id ?? 'other'}`}
				{@const { ownedCount, tickableCount } = shelfStore.countGroup(group.id)}
				<section aria-labelledby={headingId} class="card-shell rounded-xl p-box-sm">
					<h2
						id={headingId}
						class="mb-text-2xs flex justify-between gap-grid-xs text-xs font-bold tracking-wide uppercase"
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
					<ul>
						{#each group.rows as row (row.id)}
							{@const name = localizeName(shelfStore.getName(row.id))}
							<li class={cn('flex items-center', row.isFamilyStart && 'mt-text-2xs first:mt-0')}>
								{#if row.isHeading}
									<span class="flex min-h-8 items-center pl-text-2xs text-sm">{name}</span>
								{:else}
									<label
										class="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-text-xs rounded-md px-text-2xs text-sm hover:bg-surface-hover sm:min-h-8"
									>
										<input
											id="shelf-{row.id}"
											type="checkbox"
											checked={shelfStore.has(row.id)}
											onchange={() => shelfStore.toggle(row.id)}
											class="size-4 shrink-0 appearance-auto accent-brand"
										/>
										<span class="text-ty-primary">{name}</span>
										<span
											class="ml-auto pl-text-xs text-xs whitespace-nowrap text-ty-silent tabular-nums"
										>
											{m.shelf_recipes({
												count: row.lineCount,
											})}
										</span>
									</label>
									<!-- Beside the label, not in it, so the checkbox's name stays the bottle's. -->
									<a
										href={localizeHref(
											resolve('/(app)/ingredient/[id]', {
												id: row.id,
											}),
										)}
										aria-label={name}
										class="flex size-11 shrink-0 items-center justify-center rounded-md text-ty-silent hover:bg-surface-hover hover:text-ty-primary sm:size-8"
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
				<div aria-hidden="true" class="flex card-shell flex-col gap-text-sm rounded-xl p-box-sm">
					<span class="skeleton-block h-3 w-24"></span>
					{#each [1, 2, 3, 4, 5, 6] as row (row)}
						<span class="skeleton-block h-4 w-full"></span>
					{/each}
				</div>
			{/each}
		{/if}
	</div>
</div>
