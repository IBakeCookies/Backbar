<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import * as m from '#lib/paraglide/messages.js';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import { cn } from '#lib/presentation/utils/index.ts';
	import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';

	const shelfStore = getShelfStore();

	let query = $state('');

	const groups = $derived(shelfStore.filterGroups(query));

	function onFilterKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter' && shelfStore.tickFirstMatch(query)) query = '';
	}
</script>

<svelte:head><title>{m.nav_shelf()} — {m.app_name()}</title></svelte:head>

<div class="flex flex-col gap-grid-xl">
	<div>
		{#if shelfStore.isLoaded}
			<h1 class="text-2xl font-semibold tracking-tight text-ty-primary sm:text-3xl">
				{shelfStore.bottleCount === 0
					? m.shelf_empty_headline()
					: m.shelf_headline({
							count: shelfStore.readyCount,
						})}
			</h1>
			<p class="mt-text-2xs leading-relaxed">
				{shelfStore.bottleCount === 0
					? m.shelf_empty_subline()
					: m.shelf_subline({
							bottles: m.shelf_bottles({
								count: shelfStore.bottleCount,
							}),
							oneAwayCount: shelfStore.oneAwayCount,
						})}
			</p>
		{:else}
			<div aria-hidden="true" class="flex flex-col gap-text-sm pt-text-2xs">
				<span class="skeleton-block h-7 w-full max-w-sm"></span>
				<span class="skeleton-block h-3.5 w-full max-w-64"></span>
			</div>
			<p class="sr-only">{m.shelf_loading()}</p>
		{/if}
	</div>

	<div class="max-w-md">
		<label class="relative block">
			<span class="sr-only">{m.shelf_filter()}</span>
			<Search
				class="pointer-events-none absolute top-1/2 left-box-sm size-4 -translate-y-1/2 text-ty-silent"
				aria-hidden="true"
			/>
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
							{group.id === null ? m.shelf_other() : localizeName(shelfStore.getName(group.id))}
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
							<li class={cn(row.isFamilyStart && 'mt-text-2xs first:mt-0')}>
								{#if row.isHeading}
									<span class="flex min-h-8 items-center pl-text-2xs text-sm">{name}</span>
								{:else}
									<label
										class="flex min-h-11 cursor-pointer items-center gap-text-xs rounded-md px-text-2xs text-sm hover:bg-surface-hover sm:min-h-8"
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
