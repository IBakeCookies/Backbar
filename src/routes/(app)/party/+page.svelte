<script lang="ts">
	import type { ShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import { resolve } from '$app/paths';
	import Check from '@lucide/svelte/icons/check';
	import Plus from '@lucide/svelte/icons/plus';
	import Printer from '@lucide/svelte/icons/printer';
	import X from '@lucide/svelte/icons/x';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { sumNumbers } from '#lib/business/utils/sum.ts';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import CocktailCard from '#lib/presentation/component/cocktail-card.svelte';
	import CocktailPhoto from '#lib/presentation/component/cocktail-photo.svelte';
	import RatingBadge from '#lib/presentation/component/rating-badge.svelte';
	import ReadinessBadge from '#lib/presentation/component/readiness-badge.svelte';
	import SeoHead from '#lib/presentation/component/seo-head.svelte';
	import Stepper from '#lib/presentation/component/stepper.svelte';
	import SuggestionPicker from '#lib/presentation/component/suggestion-picker.svelte';
	import { Button } from '#lib/presentation/component/ui/button/index.ts';
	import { formatAmount, formatMillilitres } from '#lib/presentation/utils/amount.ts';
	import {
		formatCocktailMeta,
		formatIngredientNames,
	} from '#lib/presentation/utils/cocktail-meta.ts';
	import { watchGridColumns } from '#lib/presentation/utils/grid-column.ts';
	import { cn } from '#lib/presentation/utils/index.ts';
	import {
		localizeName,
		sortByCountThenLocalizedName,
		sortByLocalizedName,
	} from '#lib/presentation/utils/locale.svelte.ts';
	import { addIngredientToShelf } from '#lib/presentation/utils/quick-add.ts';

	const shelfStore = getShelfStore();
	const getName = (ingredientId: string) => shelfStore.getName(ingredientId);

	let readyColumnCount = $state(1);

	const picks = $derived(shelfStore.partyPicks);
	const missingBottles = $derived(shelfStore.partyMissingBottles);
	const missingOrder = $derived(
		sortByCountThenLocalizedName(
			[...missingBottles.keys()],
			(ingredientId) => missingBottles.get(ingredientId)!.length,
			getName,
		),
	);
	const amounts = $derived(shelfStore.partyAmounts);
	const unfilledOptionalIds = $derived(shelfStore.partyUnfilledOptionalIds);
	const runningLowIds = $derived(shelfStore.partyRunningLowIds);
	const garnishes = $derived(shelfStore.partyGarnishes);
	const batches = $derived(shelfStore.partyBatches);
	const suggestions = $derived(shelfStore.partySuggestions);

	const summary = $derived(
		[
			m.party_summary_cocktails({
				count: picks.length,
			}),
			m.party_summary_drinks({
				count: sumNumbers(picks.map((pick) => pick.servings)),
			}),
			...(missingBottles.size > 0
				? [
						m.party_summary_bottles({
							count: missingBottles.size,
						}),
					]
				: []),
		].join(' · '),
	);
</script>

<SeoHead title="{m.party_title()} — {m.app_name()}" description={m.party_description()} />

{#snippet prepHeading(id: string, title: string)}
	<h3 {id} class="text-sm font-semibold text-ty-primary">{title}</h3>
{/snippet}

{#snippet prepCounts(id: string, title: string, counts: ShelfStore['partyGlasses'])}
	<div class="flex flex-col gap-text-xs">
		{@render prepHeading(id, title)}
		<ul aria-labelledby={id} class="flex flex-wrap gap-text-xs">
			{#each sortByCountThenLocalizedName( [...counts.keys()], (key) => counts.get(key)!.count, (key) => counts.get(key)!.name ) as { id: key, name } (key)}
				<li class="label-badge text-ty-secondary">
					{name}
					<span class="font-bold text-ty-primary tabular-nums">{counts.get(key)!.count}</span>
				</li>
			{/each}
		</ul>
	</div>
{/snippet}

<div class="flex flex-col gap-grid-lg">
	<div class="flex flex-wrap items-end justify-between gap-x-box-sm gap-y-text-sm">
		<div class="flex min-w-0 flex-[1_1_20rem] flex-col gap-text-2xs">
			<h1
				id="party-title"
				class="text-2xl font-semibold tracking-tight text-ty-primary sm:text-3xl"
			>
				{m.party_title()}
			</h1>
			{#if picks.length > 0}
				<p class="text-ty-secondary">{summary}</p>
			{/if}
		</div>
		<div
			class={cn(
				'flex min-w-0 gap-text-xs print:hidden',
				picks.length > 0 ? 'max-w-xl flex-[1_1_26rem]' : 'max-w-md flex-[1_1_20rem]',
			)}
		>
			<SuggestionPicker
				label={m.party_add_label()}
				placeholder={m.party_add_placeholder()}
				suggest={(query) => shelfStore.suggestCocktails(query)}
				getName={(cocktailId) => shelfStore.getCocktail(cocktailId).name}
				onPick={(cocktailId) => shelfStore.addPartyPick(cocktailId)}
				isDisabled={!shelfStore.isLoaded}
				inputClass="border-solid backdrop-blur lg:min-h-11"
				class="min-w-0 flex-1"
			/>
			{#if picks.length > 0}
				<Button
					variant="outline"
					onclick={() => window.print()}
					class="h-11 px-box-md max-sm:w-11 max-sm:px-0"
				>
					<Printer aria-hidden="true" /><span class="max-sm:sr-only">{m.party_print()}</span>
				</Button>
			{/if}
		</div>
	</div>

	{#if !shelfStore.isLoaded}
		<div aria-hidden="true" class="flex card-shell flex-col gap-text-md rounded-xl p-box-md">
			{#each [1, 2, 3] as row (row)}
				<span class="skeleton-block h-11 w-full"></span>
			{/each}
		</div>
		<p class="sr-only">{m.shelf_loading()}</p>
	{:else if picks.length === 0}
		<div
			class="flex card-shell flex-wrap items-center justify-between gap-x-box-xl gap-y-text-sm rounded-xl p-box-md"
		>
			<p class="leading-relaxed">{m.party_empty()}</p>
			{#if shelfStore.readyCount === 0}
				<Button href={localizeHref(resolve('cocktails'))} class="h-11 px-box-md">
					{m.party_browse()}
				</Button>
			{/if}
		</div>
	{:else}
		<!-- On a desktop, picks, then Batch ahead and Prep, on the left, Missing bottles and Amounts spanning both rows on the right. -->
		<div
			class="flex flex-col gap-grid-lg lg:grid lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:items-start print:flex"
		>
			<ul
				aria-labelledby="party-title"
				class="card-shell rounded-xl px-box-md py-box-xs print:hidden"
			>
				{#each picks as pick (pick.cocktail.id)}
					{@const { cocktail, servings } = pick}
					{@const { missing } = shelfStore.matchCocktail(cocktail.id)!}
					{@const rating = shelfStore.getRating(cocktail.id)}
					{@const summary = shelfStore.summarizeCocktail(cocktail.id)}
					<li class="flex flex-wrap items-center gap-x-box-sm gap-y-text-xs divided-row">
						<CocktailPhoto
							photo={cocktail.photo}
							glassShape={summary.glassShape}
							liquidColor={summary.liquidColor}
							iconClass="size-5"
							glassClass="h-10 w-7.5 stroke-[1.25]"
							class="size-12 shrink-0 rounded-lg"
						/>
						<div class="flex min-w-0 flex-1 basis-48 flex-col gap-text-3xs">
							<div class="flex flex-wrap items-center gap-x-text-sm gap-y-text-3xs">
								<a
									href={localizeHref(
										resolve('/(app)/cocktail/[id]', {
											id: cocktail.id,
										}),
									)}
									class="font-semibold text-ty-primary hover:underline">{cocktail.name}</a
								>
								<ReadinessBadge
									missingCount={missing.length}
									missingLabel={m.party_needs({
										names: missing
											.map((ingredientId) => localizeName(getName(ingredientId)))
											.join(', '),
									})}
									class="shrink whitespace-normal"
								/>
								{#if rating}
									<RatingBadge {rating} />
								{/if}
							</div>
							<p class="text-xs text-ty-silent">{formatCocktailMeta(cocktail, true)}</p>
							<p class="text-sm text-ty-secondary">
								{formatIngredientNames(summary.ingredientIds, getName)}
							</p>
						</div>
						<div class="ml-auto flex items-center gap-text-xs">
							<Stepper
								bind:value={
									() => servings, (value) => shelfStore.setPartyServings(cocktail.id, value)
								}
								min={1}
								label={m.party_servings({
									name: cocktail.name,
								})}
								decreaseLabel={m.cocktail_servings_fewer()}
								increaseLabel={m.cocktail_servings_more()}
								text={m.cocktail_servings_count({
									count: servings,
								})}
							/>
							<button
								type="button"
								aria-label={m.party_remove({
									name: cocktail.name,
								})}
								onclick={() => shelfStore.removePartyPick(cocktail.id)}
								class="flex size-11 items-center justify-center rounded-md text-ty-secondary hover:bg-surface-hover hover:text-ty-primary sm:size-8"
							>
								<X class="size-4" aria-hidden="true" />
							</button>
						</div>
					</li>
				{/each}
			</ul>

			<div class="flex min-w-0 flex-col gap-grid-lg lg:col-start-2 lg:row-span-2">
				<section aria-labelledby="party-missing" class="flex flex-col gap-grid-sm">
					<h2 id="party-missing" class="list-heading">{m.party_missing()}</h2>
					{#if missingOrder.length === 0}
						<p class="text-sm text-ty-silent">{m.party_missing_none()}</p>
					{:else}
						<ul class="card-shell rounded-xl px-box-md py-box-xs">
							{#each missingOrder as { id, name } (id)}
								<li class="flex flex-wrap items-center gap-x-box-sm gap-y-text-xs divided-row">
									<Button
										variant="outline"
										size="sm"
										aria-label={m.cocktails_add({
											name,
										})}
										onclick={() => addIngredientToShelf(shelfStore, id)}
										class="h-11 sm:h-8"
									>
										<Plus aria-hidden="true" />{name}
									</Button>
									<span class="text-sm text-ty-secondary">
										<span class="font-semibold text-ty-primary tabular-nums"
											>{amounts
												.get(id)!
												.filter((total) => !total.isOptional)
												.map((total) => formatAmount(total, 1))
												.join(', ')}</span
										>
										·
										{m.party_missing_for({
											names: missingBottles
												.get(id)!
												.map((cocktailId) => shelfStore.getCocktail(cocktailId).name)
												.join(', '),
										})}
									</span>
								</li>
							{/each}
						</ul>
					{/if}
				</section>

				<section aria-labelledby="party-amounts" class="flex flex-col gap-grid-sm">
					<h2 id="party-amounts" class="list-heading">{m.party_amounts()}</h2>
					<div class="card-shell rounded-xl px-box-md py-box-xs">
						<table class="w-full text-sm">
							<thead>
								<tr class="text-left text-2xs tracking-wide text-ty-silent uppercase">
									<th scope="col" class="py-box-2xs pr-text-sm font-bold">{m.party_ingredient()}</th
									>
									<th scope="col" class="py-box-2xs pr-text-sm text-right font-bold"
										>{m.party_total()}</th
									>
									<th scope="col" class="py-box-2xs font-bold">{m.party_shelf()}</th>
								</tr>
							</thead>
							<tbody>
								{#each sortByLocalizedName([...amounts.keys()], getName) as { id, name } (id)}
									{#each amounts.get(id)! as total, index (index)}
										<tr class="border-t border-line-soft">
											<th
												scope="row"
												class="py-box-xs pr-text-sm text-left font-medium text-ty-primary"
											>
												<span>{name}</span>
												{#if total.isOptional}
													<span class="text-xs font-normal text-ty-silent"
														>{m.party_optional()}</span
													>
												{/if}
											</th>
											<td
												class="py-box-xs pr-text-sm text-right whitespace-nowrap text-ty-primary tabular-nums"
												>{formatAmount(total, 1)}</td
											>
											<td class="py-box-xs">
												{#if missingBottles.has(id)}
													<span
														class="label-badge border-warning-tint bg-warning-wash text-warning-strong"
														>{m.party_buy()}</span
													>
												{:else if total.isOptional && unfilledOptionalIds.has(id)}
													<span class="text-ty-silent">{m.party_not_on_shelf()}</span>
												{:else if runningLowIds.has(id)}
													<span class="inline-block label-badge text-ty-secondary"
														>{m.home_running_low()}</span
													>
												{:else}
													<span class="inline-flex items-center gap-text-3xs text-ty-silent"
														><Check
															class="size-3.5"
															aria-hidden="true"
														/>{m.cocktail_on_shelf()}</span
													>
												{/if}
											</td>
										</tr>
									{/each}
								{/each}
							</tbody>
						</table>
					</div>
				</section>
			</div>

			<div class="flex min-w-0 flex-col gap-grid-lg lg:col-start-1 print:hidden">
				{#if batches.length > 0}
					<section
						aria-labelledby="party-batch"
						class="flex card-shell flex-col gap-text-xs rounded-xl p-box-md"
					>
						<h2 id="party-batch" class="card-heading">
							{m.party_batch()}
						</h2>
						<p class="text-sm text-ty-silent">{m.party_batch_hint()}</p>
						<div>
							{#each batches as { cocktail, servings, lines, total, pour, isFreezable, isOverIce } (cocktail.id)}
								<article class="flex flex-col gap-text-xs divided-row text-sm last:pb-0">
									<h3 class="font-semibold text-ty-primary">
										{m.party_garnish({
											name: cocktail.name,
											servings,
										})}
									</h3>
									<ul class="flex flex-col gap-text-2xs">
										{#each lines as line, index (index)}
											<li class="text-ty-secondary">
												<span class="font-semibold text-ty-primary tabular-nums"
													>{formatAmount(line, 1)}</span
												>
												{localizeName(getName(line.ingredientId))}
												{#if line.isOptional}
													<span class="text-xs text-ty-silent">{m.party_optional()}</span>
												{/if}
											</li>
										{/each}
									</ul>
									<div class="text-ty-secondary">
										<p>
											{(isFreezable ? m.party_batch_freezer : m.party_batch_fridge)({
												total: formatMillilitres(total),
											})}
										</p>
										<p>
											{(isOverIce ? m.party_batch_pour_over_ice : m.party_batch_pour)({
												pour: formatMillilitres(pour),
											})}
										</p>
									</div>
								</article>
							{/each}
						</div>
					</section>
				{/if}

				<section
					aria-labelledby="party-prep"
					class="flex card-shell flex-col gap-box-sm rounded-xl p-box-md"
				>
					<h2 id="party-prep" class="card-heading">
						{m.party_prep()}
					</h2>
					<div class="flex flex-wrap gap-x-box-lg gap-y-box-sm">
						{@render prepCounts('party-glasses', m.party_glasses(), shelfStore.partyGlasses)}
						{@render prepCounts('party-method', m.party_method(), shelfStore.partyMethods)}
					</div>
					{#if garnishes.length > 0}
						<div class="flex flex-col gap-text-xs">
							{@render prepHeading('party-garnish', m.cocktail_garnish())}
							<ul aria-labelledby="party-garnish" class="flex flex-col gap-text-2xs text-sm">
								{#each garnishes as { cocktail, servings, garnish } (cocktail.id)}
									<li>
										<span class="font-semibold text-ty-primary"
											>{m.party_garnish({
												name: cocktail.name,
												servings,
											})}</span
										>
										<span class="text-ty-secondary">· {garnish}</span>
									</li>
								{/each}
							</ul>
						</div>
					{/if}
				</section>
			</div>
		</div>
	{/if}
	{#if suggestions.length > 0}
		<section aria-labelledby="party-ready" class="flex flex-col gap-grid-sm print:hidden">
			<div class="flex min-h-11 flex-wrap items-center justify-between gap-grid-sm">
				<div>
					<h2 id="party-ready" class="list-heading">
						<span>{m.cocktails_ready()}</span>
						<span class="count-badge">{shelfStore.readyCount}</span>
					</h2>
					<p class="mt-text-3xs text-sm text-ty-silent">{m.party_ready_hint()}</p>
				</div>
				{#if shelfStore.readyCount > readyColumnCount}
					<Button
						variant="outline"
						href={localizeHref(resolve('cocktails'))}
						class="h-11 px-box-sm"
					>
						{m.home_see_all({
							count: shelfStore.readyCount,
						})}
					</Button>
				{/if}
			</div>
			<div
				class="card-grid"
				{@attach watchGridColumns((count) => {
					readyColumnCount = count;
				})}
			>
				{#each suggestions.slice(0, readyColumnCount) as match (match.cocktailId)}
					<CocktailCard
						cocktail={shelfStore.getCocktail(match.cocktailId)}
						{match}
						summary={shelfStore.summarizeCocktail(match.cocktailId)}
						rating={shelfStore.getRating(match.cocktailId)}
						{getName}
						onAdd={(ingredientId) => addIngredientToShelf(shelfStore, ingredientId)}
						isOnParty={shelfStore.hasPartyPick(match.cocktailId)}
						onPartyToggle={() => shelfStore.togglePartyPick(match.cocktailId)}
					/>
				{/each}
			</div>
		</section>
	{/if}
</div>
