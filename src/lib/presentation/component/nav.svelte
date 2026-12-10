<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Languages from '@lucide/svelte/icons/languages';
	import Martini from '@lucide/svelte/icons/martini';
	import * as m from '#lib/paraglide/messages.js';
	import { deLocalizeUrl, locales, localizeHref, type Locale } from '#lib/paraglide/runtime.js';
	import * as DropdownMenu from '#lib/presentation/component/ui/dropdown-menu/index.ts';
	import { cn } from '#lib/presentation/utils/index.ts';
	import {
		activeLocale,
		switchLocale,
		localeLabel,
	} from '#lib/presentation/utils/locale.svelte.ts';

	interface Props {
		// Right-side controls, wired by the layout
		actions?: Snippet;
		bottleCount: number;
		class?: string;
	}

	let { actions, bottleCount, class: className }: Props = $props();
</script>

{#snippet link(path: '' | 'cocktails' | 'shelf' | 'party', label: string, count = 0)}
	{@const pathname = deLocalizeUrl(page.url).pathname}
	<!-- A cocktail's own page sits under Cocktails. -->
	{@const isCurrent =
		pathname === resolve(path) ||
		(path === 'cocktails' && pathname.startsWith(resolve('cocktail/')))}
	<a
		href={localizeHref(resolve(path))}
		aria-current={isCurrent ? 'page' : undefined}
		class={cn(
			'inline-flex min-h-11 flex-1 items-center justify-center gap-text-xs rounded-lg px-text-2xs text-sm font-semibold transition-colors md:min-h-10 md:flex-none md:px-box-sm',
			isCurrent ? 'bg-control text-ty-primary' : 'hover:bg-surface-hover hover:text-ty-primary',
		)}
	>
		<span>{label}</span>
		{#if count}
			<span class="text-ty-silent tabular-nums">{count}</span>
		{/if}
	</a>
{/snippet}

<header
	class={cn(
		'sticky top-0 z-20 border-b border-line-soft bg-surface-float backdrop-blur',
		className,
	)}
>
	<div
		class="page-column flex flex-wrap items-center gap-x-grid-xl gap-y-grid-xs py-box-md md:flex-nowrap"
	>
		<!-- The href carries the locale: on /de/* an unprefixed one drops the visitor back to English. -->
		<a href={localizeHref(resolve(''))} class="flex items-center gap-text-xs">
			<Martini class="h-6 w-6 shrink-0 text-brand" aria-hidden="true" />
			<span class="text-lg font-bold tracking-tight text-ty-primary">{m.app_name()}</span>
		</a>

		<!-- Its own full-width row on a phone, beside the logo from md up. -->
		<nav
			aria-label={m.nav_main()}
			class="order-last flex w-full gap-text-2xs rounded-lg bg-surface-inset p-text-3xs md:order-none md:w-auto md:bg-transparent md:p-0"
		>
			{@render link('', m.nav_home())}
			{@render link('cocktails', m.nav_cocktails())}
			{@render link('shelf', m.nav_shelf(), bottleCount)}
			{@render link('party', m.nav_party())}
		</nav>

		<div class="ml-auto flex items-center gap-grid-xs">
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					<Languages class="h-4 w-4 shrink-0" />
					<!-- Not an `aria-label`: it would replace the locale name the button shows,
					     and a name that omits its visible text fails WCAG 2.5.3. -->
					<span class="sr-only">{m.nav_switch_language()}</span>
					<span class="hidden md:inline">{localeLabel(activeLocale.value)}</span>
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end" class="w-max min-w-40">
					<DropdownMenu.RadioGroup
						value={activeLocale.value}
						onValueChange={(v) => switchLocale(v as Locale)}
					>
						{#each locales as locale (locale)}
							<DropdownMenu.RadioItem value={locale} class="cursor-pointer">
								{localeLabel(locale)}
							</DropdownMenu.RadioItem>
						{/each}
					</DropdownMenu.RadioGroup>
				</DropdownMenu.Content>
			</DropdownMenu.Root>

			{@render actions?.()}
		</div>
	</div>
</header>
