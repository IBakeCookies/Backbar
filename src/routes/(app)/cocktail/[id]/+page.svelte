<script lang="ts">
	import type { PageProps } from './$types';
	import type { RecipeRow } from '#lib/business/model/matching.ts';
	import type { RecipeLine } from '#lib/business/type/catalogue.ts';
	import { goto, onNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowRightLeft from '@lucide/svelte/icons/arrow-right-left';
	import Check from '@lucide/svelte/icons/check';
	import CircleDashed from '@lucide/svelte/icons/circle-dashed';
	import Martini from '@lucide/svelte/icons/martini';
	import Minus from '@lucide/svelte/icons/minus';
	import PartyPopper from '@lucide/svelte/icons/party-popper';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import ThumbsDown from '@lucide/svelte/icons/thumbs-down';
	import ThumbsUp from '@lucide/svelte/icons/thumbs-up';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import X from '@lucide/svelte/icons/x';
	import * as m from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { splitSteps } from '#lib/business/utils/step.ts';
	import { getShelfStore } from '#lib/business/store/shelf-store.svelte.ts';
	import CocktailPhoto from '#lib/presentation/component/cocktail-photo.svelte';
	import MixingView from '#lib/presentation/component/mixing-view.svelte';
	import RatingBadge from '#lib/presentation/component/rating-badge.svelte';
	import ReadinessBadge from '#lib/presentation/component/readiness-badge.svelte';
	import Stepper from '#lib/presentation/component/stepper.svelte';
	import { Button } from '#lib/presentation/component/ui/button/index.ts';
	import * as Dialog from '#lib/presentation/component/ui/dialog/index.ts';
	import { formatAbv, formatAmount, formatPercent } from '#lib/presentation/utils/amount.ts';
	import { formatDate } from '#lib/presentation/utils/date.ts';
	import { onFirstClick, onLinkClick } from '#lib/presentation/utils/double-click.ts';
	import { cn } from '#lib/presentation/utils/index.ts';
	import { localizeName } from '#lib/presentation/utils/locale.svelte.ts';
	import { addIngredientToShelf, markCocktailMade } from '#lib/presentation/utils/quick-add.ts';
	import { TASTE_LABEL } from '#lib/presentation/utils/taste-label.ts';

	type Row = RecipeRow<RecipeLine>;

	// Total, so a new row state fails to compile until it has an icon and a colour.
	const ROW_ICON: Record<Row['state'], { component: typeof Check; class: string }> = {
		optional: {
			component: Minus,
			class: 'text-ty-ghost',
		},
		assumed: {
			component: Minus,
			class: 'text-ty-ghost',
		},
		owned: {
			component: Check,
			class: 'text-success',
		},
		missing: {
			component: CircleDashed,
			class: 'text-warning',
		},
		make: {
			component: ArrowRightLeft,
			class: 'text-brand',
		},
		instead: {
			component: ArrowRightLeft,
			class: 'text-brand',
		},
		substitute: {
			component: ArrowRightLeft,
			class: 'text-brand',
		},
	};

	const READ_MORE_LENGTH = 280;

	let { params }: PageProps = $props();

	const shelfStore = getShelfStore();
	const match = $derived(shelfStore.matchCocktail(params.id));

	let isAboutExpanded = $state(false);
	let isDeleteOpen = $state(false);
	let servings = $state(1);
	// Only in the page load that opened it: a reload closes it, but leaves its history entry.
	let isMixing = $derived(page.state.mixingLoad === performance.timeOrigin);

	// The page is reused when one cocktail links to another, which starts folded and at one serving.
	// Folded before it renders, so Back restores its scroll against the folded page.
	// Start mixing stays on the cocktail. Never told by `shallow`: Back to such an entry has it set too.
	onNavigate(({ from, to }) => {
		if (from?.params?.id === to?.params?.id) return;

		isAboutExpanded = false;
		servings = 1;
	});

	/** Opens in a history entry of its own, so the browser's Back closes it. */
	function startMixing() {
		return goto(page.url.href, {
			state: {
				mixingLoad: performance.timeOrigin,
			},
			shallow: true,
		});
	}

	/** Reads closed at once: the entry pops later, and a second press must not go back twice. */
	function closeMixing() {
		isMixing = false;
		history.back();
	}

	function finishMixing(cocktailId: string) {
		// A double tap lands while the view fades out.
		if (!isMixing) return;

		closeMixing();
		markCocktailMade(shelfStore, cocktailId);
	}

	/** Deleted once the page has left, so it never reads "not found"; replaced, so Back skips it. */
	async function deleteCocktail(cocktailId: string) {
		isDeleteOpen = false;

		await goto(localizeHref(resolve('cocktails')), {
			replaceState: true,
		});

		shelfStore.deleteOwnCocktail(cocktailId);
	}

	function getName(ingredientId: string) {
		return localizeName(shelfStore.getName(ingredientId));
	}

	function describeRow(row: Row): string {
		const ingredient = getName(row.line.ingredientId);

		switch (row.state) {
			case 'optional':
				return m.cocktail_optional();
			case 'assumed':
				return m.cocktail_always_on_hand();
			case 'owned':
				return m.cocktail_on_shelf();
			case 'missing':
				return m.cocktails_missing();
			case 'make':
				return m.cocktails_from({
					ingredient,
					bottle: getName(row.filledBy),
				});
			case 'instead':
				return m.cocktails_instead({
					bottle: getName(row.filledBy),
					ingredient,
				});
			case 'substitute':
				return m.cocktail_substitute({
					bottle: getName(row.filledBy),
				});
		}
	}

	/** Mid-drink, a bottle you have as named needs no word. */
	function toMixingRow(row: Row) {
		return {
			name: getName(row.line.ingredientId),
			amount: formatAmount(row.line, servings),
			detail: row.state === 'owned' || row.state === 'assumed' ? undefined : describeRow(row),
			isMissing: row.state === 'missing',
		};
	}
</script>

<svelte:head>
	<title>{match?.cocktail.name ?? m.nav_cocktails()} — {m.app_name()}</title>
</svelte:head>

{#snippet fact(label: string, value: string)}
	<span class="inline-flex gap-text-xs rounded-lg bg-control px-text-sm py-text-3xs backdrop-blur">
		<span class="text-ty-secondary">{label}</span>
		<strong class="font-semibold text-ty-primary">{value}</strong>
	</span>
{/snippet}

{#snippet noteBox(cocktailId: string)}
	<textarea
		id="cocktail-note"
		aria-labelledby="cocktail-note-label"
		rows="3"
		bind:value={
			() => shelfStore.getNote(cocktailId) ?? '', (note) => shelfStore.setNote(cocktailId, note)
		}
		class="field-input leading-relaxed"></textarea>
{/snippet}

{#snippet rateButton(
	label: string,
	Icon: typeof ThumbsUp,
	isPressed: boolean,
	onToggle: () => void,
)}
	<button
		type="button"
		aria-pressed={isPressed}
		onclick={onFirstClick(onToggle)}
		class={cn(
			'inline-flex min-h-11 flex-1 items-center justify-center whitespace-nowrap gap-text-xs rounded-lg border px-text-sm text-sm font-semibold backdrop-blur',
			isPressed ? 'border-brand-tint bg-brand-wash text-brand-strong' : 'text-ty-primary',
		)}
	>
		<Icon class="size-4" aria-hidden="true" />
		<span>{label}</span>
	</button>
{/snippet}

<div class="flex flex-col gap-grid-lg">
	<a
		href={localizeHref(resolve('cocktails'))}
		class="inline-flex min-h-11 items-center gap-text-xs self-start text-sm font-semibold text-ty-secondary hover:text-ty-primary"
	>
		<ArrowLeft class="size-4" aria-hidden="true" />
		<span>{m.cocktail_all()}</span>
	</a>

	{#if !shelfStore.isLoaded}
		<div aria-hidden="true" class="flex flex-col gap-grid-lg">
			<div class="flex flex-col gap-text-md">
				<span class="skeleton-block h-10 w-full max-w-sm"></span>
				<span class="skeleton-block h-6 w-full max-w-md"></span>
			</div>
			<div class="flex flex-wrap items-start gap-grid-lg">
				<div class="flex flex-[1_1_18rem] flex-col gap-grid-sm lg:max-w-md">
					<span class="skeleton-block aspect-16/10 rounded-xl sm:aspect-4/5"></span>
					<span class="skeleton-block h-11 w-full"></span>
					<span class="skeleton-block h-11 w-full"></span>
					<span class="skeleton-block h-11 w-full"></span>
				</div>
				<div
					class="flex min-w-0 flex-[999_1_30rem] card-shell flex-col gap-text-md rounded-xl p-box-md"
				>
					<span class="skeleton-block h-11 w-32 sm:h-8"></span>
					{#each [1, 2, 3, 4] as line (line)}
						<span class="skeleton-block h-5 w-full"></span>
					{/each}
				</div>
			</div>
		</div>
		<p class="sr-only">{m.shelf_loading()}</p>
	{:else if match === undefined}
		<div class="flex flex-col gap-text-sm">
			<h1 class="text-2xl font-semibold tracking-tight text-ty-primary sm:text-3xl">
				{m.cocktail_not_found()}
			</h1>
			<p class="leading-relaxed">{m.cocktail_not_found_body()}</p>
		</div>
	{:else}
		{@const { cocktail, tastes, tags, missing, rows } = match}
		{@const rating = shelfStore.getRating(cocktail.id)}
		{@const isOnParty = shelfStore.hasPartyPick(cocktail.id)}
		{@const made = shelfStore.getMade(cocktail.id)}
		{@const isOwn = shelfStore.isOwnCocktail(cocktail.id)}
		{@const steps = splitSteps(cocktail.instructions)}
		<!-- Upstream's steps are English; the user's own are in whatever they typed. -->
		{@const stepLanguage = isOwn ? undefined : 'en'}
		{@const { glassShape, liquidColor } = shelfStore.summarizeCocktail(cocktail.id)}
		<div class="flex flex-wrap items-start justify-between gap-x-grid-lg gap-y-grid-md">
			<div class="flex min-w-0 flex-[1_1_22.5rem] flex-col gap-text-lg">
				<h1 class="text-3xl leading-tight font-bold tracking-tight text-ty-primary sm:text-5xl">
					{cocktail.name}
				</h1>
				<div class="flex flex-wrap gap-text-xs text-sm">
					<ReadinessBadge missingCount={missing.length} class="backdrop-blur" />
					{#if cocktail.glass}
						{@render fact(m.cocktail_glass(), localizeName(cocktail.glass))}
					{/if}
					{#if cocktail.method}
						{@render fact(m.cocktail_method(), localizeName(cocktail.method))}
					{/if}
					{#if cocktail.abv !== null}
						{@render fact(m.cocktail_abv(), formatAbv(cocktail.abv))}
					{/if}
					{#if tastes.length > 0}
						{@render fact(
							m.cocktails_taste(),
							tastes.map((taste) => TASTE_LABEL[taste]()).join(', '),
						)}
					{/if}
					{#each tags as tag (tag.en)}
						<span class="rounded-lg border px-text-sm py-text-3xs text-ty-secondary backdrop-blur">
							{localizeName(tag)}
						</span>
					{/each}
				</div>
			</div>
			{#if isOwn}
				<div class="flex flex-wrap gap-text-xs">
					<Button
						href={localizeHref(
							resolve('/(app)/cocktail/[id]/edit', {
								id: cocktail.id,
							}),
						)}
						variant="outline"
						size="sm"
						class="h-11 px-text-sm"
					>
						<Pencil aria-hidden="true" />
						<span>{m.edit_cocktail_title()}</span>
					</Button>
					<Dialog.Root bind:open={isDeleteOpen}>
						<Dialog.Trigger class="h-11 px-text-sm">
							<Trash2 aria-hidden="true" />
							<span>{m.cocktail_delete()}</span>
						</Dialog.Trigger>
						<Dialog.Content class="max-w-sm">
							<Dialog.Title class="text-lg tracking-tight text-ty-primary normal-case">
								{m.cocktail_delete_title({
									name: cocktail.name,
								})}
							</Dialog.Title>
							<p class="mt-text-xs text-sm">{m.cocktail_delete_body()}</p>
							<div class="mt-box-md flex justify-end gap-text-sm">
								<Button
									variant="outline"
									class="h-11 px-box-sm"
									onclick={() => (isDeleteOpen = false)}
								>
									{m.common_cancel()}
								</Button>
								<Button
									variant="destructive"
									class="h-11 px-box-sm"
									onclick={() => deleteCocktail(cocktail.id)}
								>
									{m.cocktail_delete_confirm()}
								</Button>
							</div>
						</Dialog.Content>
					</Dialog.Root>
				</div>
			{/if}
		</div>

		<div class="flex flex-wrap items-start gap-grid-lg">
			<div class="flex flex-[1_1_18rem] flex-col gap-grid-sm lg:sticky lg:top-22 lg:max-w-md">
				<figure class="relative">
					<CocktailPhoto
						photo={cocktail.photo}
						{glassShape}
						{liquidColor}
						iconClass="size-24"
						glassClass="aspect-3/4 h-4/5 stroke-3"
						class="aspect-16/10 rounded-xl backdrop-blur sm:aspect-4/5"
					/>
					<!-- Credited whether or not the photo loads: the glass stands in for it. -->
					{#if cocktail.photo?.credit}
						<figcaption
							class="absolute top-box-sm left-box-sm rounded-md bg-surface-page px-text-xs py-text-3xs text-xs text-ty-secondary"
						>
							{m.cocktail_photo_credit({
								credit: cocktail.photo.credit,
							})}
						</figcaption>
					{/if}
				</figure>
				<div role="group" aria-label={m.cocktail_rate()} class="flex flex-wrap gap-text-xs">
					{@render rateButton(m.cocktail_like(), ThumbsUp, rating === 'like', () =>
						shelfStore.toggleRating(cocktail.id, 'like'),
					)}
					{@render rateButton(m.cocktail_dislike(), ThumbsDown, rating === 'dislike', () =>
						shelfStore.toggleRating(cocktail.id, 'dislike'),
					)}
				</div>
				{#if rating === 'dislike'}
					<p class="text-sm text-ty-silent">{m.cocktail_disliked_note()}</p>
				{/if}
				<Button
					variant="outline"
					class="h-11 px-box-sm"
					onclick={onFirstClick(() => shelfStore.togglePartyPick(cocktail.id))}
				>
					<PartyPopper aria-hidden="true" />
					{isOnParty ? m.cocktail_party_remove() : m.cocktail_party_add()}
				</Button>
				<Button
					variant={missing.length === 0 ? 'default' : 'outline'}
					class="h-11 px-box-sm backdrop-blur"
					onclick={onFirstClick(() => markCocktailMade(shelfStore, cocktail.id))}
				>
					<Martini aria-hidden="true" />
					{m.cocktail_made()}
				</Button>
				{#if made}
					<div class="flex items-center justify-between gap-text-xs">
						<p class="text-sm text-ty-silent">
							{m.cocktail_made_count({
								count: made.count,
								date: formatDate(made.lastMadeAt),
							})}
						</p>
						<button
							type="button"
							aria-label={m.cocktail_made_remove_last()}
							onclick={onFirstClick(() => shelfStore.unmarkLastMade(cocktail.id))}
							class="flex size-11 shrink-0 items-center justify-center rounded-md text-ty-secondary hover:text-ty-primary sm:size-8"
						>
							<X class="size-3.5" aria-hidden="true" />
						</button>
					</div>
				{/if}
			</div>

			<div class="flex min-w-0 flex-[999_1_30rem] flex-col gap-grid-md">
				<section
					aria-labelledby="cocktail-ingredients"
					class="flex card-shell flex-col rounded-xl p-box-md"
				>
					<div class="flex flex-wrap items-center justify-between gap-text-md">
						<h2
							id="cocktail-ingredients"
							class="text-lg font-semibold tracking-tight text-ty-primary"
						>
							{m.cocktail_ingredients()}
						</h2>
						<Stepper
							bind:value={servings}
							min={1}
							label={m.cocktail_servings()}
							decreaseLabel={m.cocktail_servings_fewer()}
							increaseLabel={m.cocktail_servings_more()}
							text={m.cocktail_servings_count({
								count: servings,
							})}
						/>
					</div>
					<ul class="mt-text-sm">
						<!-- By index: a recipe can name one ingredient twice. -->
						{#each rows as row, index (index)}
							{@const rowIcon = ROW_ICON[row.state]}
							{@const name = getName(row.line.ingredientId)}
							<li class="flex items-start gap-box-xs border-t border-line-soft py-box-xs">
								<rowIcon.component
									class={cn('mt-text-3xs size-4.5 shrink-0', rowIcon.class)}
									aria-hidden="true"
								/>
								<div class="min-w-0 flex-1">
									<div class="flex items-baseline justify-between gap-text-md">
										<a
											href={localizeHref(
												resolve('/(app)/ingredient/[id]', {
													id: row.line.ingredientId,
												}),
											)}
											onclick={onLinkClick}
											class={cn(
												'font-semibold hover:underline',
												row.state === 'optional' ? 'text-ty-secondary' : 'text-ty-primary',
											)}>{name}</a
										>
										<span class="shrink-0 text-ty-primary tabular-nums">
											{formatAmount(row.line, servings)}
										</span>
									</div>
									<p
										class={cn(
											'mt-text-3xs text-sm',
											row.state === 'missing'
												? 'font-semibold text-warning-strong'
												: 'text-ty-silent',
										)}
									>
										{describeRow(row)}
									</p>
									{#if row.line.note}
										<p lang="en" class="mt-text-3xs text-sm text-ty-silent">{row.line.note}</p>
									{/if}
									{#if row.line.substituteIds.length > 0}
										<p class="mt-text-3xs text-xs text-ty-silent">
											{m.cocktail_substitutes({
												names: row.line.substituteIds.map(getName).join(', '),
											})}
										</p>
									{/if}
									{#if row.state === 'missing'}
										<button
											type="button"
											onclick={() => addIngredientToShelf(shelfStore, row.line.ingredientId)}
											class="mt-text-sm inline-flex min-h-11 items-center gap-text-2xs rounded-lg border border-warning-tint bg-warning-wash px-text-sm text-sm font-semibold text-warning-strong hover:border-warning-line sm:min-h-8"
										>
											<Plus class="size-3" aria-hidden="true" />
											<span>
												{m.cocktails_add({
													name,
												})}
											</span>
										</button>
									{/if}
								</div>
							</li>
						{/each}
					</ul>
					{#if cocktail.garnish}
						<p class="border-t border-line-soft pt-box-xs text-sm leading-relaxed">
							<strong class="font-semibold text-ty-primary">{m.cocktail_garnish()}</strong>
							<span lang="en" class="text-ty-secondary">{cocktail.garnish}</span>
						</p>
					{/if}
				</section>

				{#if steps.length > 0}
					<section aria-labelledby="cocktail-instructions" class="card-shell rounded-xl p-box-md">
						<div class="flex flex-wrap items-center justify-between gap-text-md">
							<h2
								id="cocktail-instructions"
								class="text-lg font-semibold tracking-tight text-ty-primary"
							>
								{m.cocktail_instructions()}
							</h2>
							<Button variant="outline" class="h-11 px-box-sm" onclick={startMixing}>
								{m.cocktail_mixing_start()}
							</Button>
						</div>
						<Dialog.Root bind:open={() => isMixing, closeMixing}>
							<Dialog.Content
								class="inset-0 h-dvh max-h-none w-full max-w-none translate-none overflow-hidden rounded-none border-0 p-0"
							>
								<MixingView
									name={cocktail.name}
									{steps}
									{stepLanguage}
									rows={rows.map(toMixingRow)}
									garnish={cocktail.garnish}
									{servings}
									onMade={() => finishMixing(cocktail.id)}
								/>
							</Dialog.Content>
						</Dialog.Root>
						<ol
							lang={stepLanguage}
							class="mt-text-sm flex list-decimal flex-col gap-text-sm pl-box-md leading-relaxed text-ty-primary"
						>
							{#each steps as step, index (index)}
								<li>{step}</li>
							{/each}
						</ol>
						<div class="mt-box-sm border-t border-line-soft pt-box-sm">
							<label
								id="cocktail-note-label"
								for="cocktail-note"
								class="text-sm font-semibold text-ty-primary"
							>
								{m.cocktail_note()}
							</label>
							{@render noteBox(cocktail.id)}
						</div>
					</section>
				{:else}
					<section aria-labelledby="cocktail-note-label" class="card-shell rounded-xl p-box-md">
						<h2
							id="cocktail-note-label"
							class="text-lg font-semibold tracking-tight text-ty-primary"
						>
							{m.cocktail_note()}
						</h2>
						{@render noteBox(cocktail.id)}
					</section>
				{/if}

				{#if cocktail.description}
					{@const isLong = cocktail.description.length > READ_MORE_LENGTH}
					<section aria-labelledby="cocktail-about" class="card-shell rounded-xl p-box-md">
						<h2 id="cocktail-about" class="text-lg font-semibold tracking-tight text-ty-primary">
							{m.cocktail_about()}
						</h2>
						<p
							lang="en"
							class={cn(
								'mt-text-sm leading-relaxed whitespace-pre-line text-ty-secondary',
								isLong && !isAboutExpanded && 'line-clamp-4',
							)}
						>
							{cocktail.description}
						</p>
						{#if isLong}
							<button
								type="button"
								aria-expanded={isAboutExpanded}
								onclick={() => (isAboutExpanded = !isAboutExpanded)}
								class="mt-text-xs min-h-11 text-sm font-semibold text-ty-primary underline sm:min-h-9"
							>
								{isAboutExpanded ? m.cocktail_show_less() : m.cocktail_read_more()}
							</button>
						{/if}
					</section>
				{/if}

				<section aria-labelledby="cocktail-similar" class="card-shell rounded-xl p-box-md">
					<h2 id="cocktail-similar" class="text-lg font-semibold tracking-tight text-ty-primary">
						{m.cocktail_similar()}
					</h2>
					<p class="mt-text-3xs text-sm text-ty-silent">{m.cocktail_similar_hint()}</p>
					<ul class="mt-text-sm">
						{#each shelfStore.listSimilarCocktails(cocktail.id) as similar (similar.cocktail.id)}
							<li class="flex items-center gap-box-xs border-t border-line-soft py-box-xs">
								<div class="min-w-0 flex-1">
									<a
										href={localizeHref(
											resolve('/(app)/cocktail/[id]', {
												id: similar.cocktail.id,
											}),
										)}
										class="font-semibold text-ty-primary hover:underline">{similar.cocktail.name}</a
									>
									{#if shelfStore.getRating(similar.cocktail.id) === 'dislike'}
										<RatingBadge rating="dislike" />
									{/if}
									<p class="mt-text-3xs text-xs text-ty-silent">
										{m.cocktail_shares({
											names: similar.sharedIds.map(getName).join(', '),
										})}
									</p>
								</div>
								<span class="shrink-0 label-badge text-ty-secondary tabular-nums"
									>{formatPercent(similar.score, 0)}</span
								>
								<ReadinessBadge missingCount={similar.missingCount} />
							</li>
						{/each}
					</ul>
				</section>
			</div>
		</div>
	{/if}
</div>
