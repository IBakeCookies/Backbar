<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import Languages from '@lucide/svelte/icons/languages';
	import Martini from '@lucide/svelte/icons/martini';
	import * as m from '#lib/paraglide/messages.js';
	import { locales, localizeHref, type Locale } from '#lib/paraglide/runtime.js';
	import * as DropdownMenu from '#lib/presentation/component/ui/dropdown-menu/index.ts';
	import { cn } from '#lib/presentation/utils/index.ts';
	import {
		activeLocale,
		switchLocale,
		localeLabel,
	} from '#lib/presentation/utils/locale.svelte.ts';

	interface Props {
		// Right-side controls (theme switcher) — wired by the layout
		actions?: Snippet;
		class?: string;
	}

	let { actions, class: className }: Props = $props();
</script>

<header
	class={cn(
		'sticky top-0 z-20 border-b border-line-soft bg-surface-float backdrop-blur',
		className,
	)}
>
	<div class="page-column flex items-center justify-between gap-grid-md py-box-md">
		<!-- The href carries the locale: on /de/* an unprefixed one drops the visitor back to English. -->
		<a href={localizeHref(resolve(''))} class="flex items-center gap-text-xs">
			<Martini class="h-6 w-6 shrink-0 text-brand" aria-hidden="true" />
			<span class="text-lg font-bold tracking-tight text-ty-primary">{m.app_name()}</span>
		</a>

		<div class="flex items-center gap-grid-xs">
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
