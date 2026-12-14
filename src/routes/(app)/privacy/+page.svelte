<script lang="ts">
	import * as m from '#lib/paraglide/messages.js';
	import SeoHead from '#lib/presentation/component/seo-head.svelte';
	import { formatDate } from '#lib/presentation/utils/date.ts';
	import { OPERATOR } from '#lib/presentation/utils/operator.ts';

	// Bump whenever the policy's content changes. Local midnight, so no time zone shows the day before.
	const updated = formatDate(new Date(2026, 11, 14).getTime());

	// The local-first story leads (it is the app's privacy posture), then the
	// cookies that qualify it, the three server-side processings, transfers, rights.
	const sections = [
		{
			heading: m.privacy_local_heading,
			body: () =>
				m.privacy_local_body({
					exportBar: m.nav_export_bar(),
				}),
		},
		{
			heading: m.privacy_cookies_heading,
			body: m.privacy_cookies_body,
		},
		{
			heading: m.privacy_hosting_heading,
			body: m.privacy_hosting_body,
		},
		{
			heading: m.privacy_analytics_heading,
			body: m.privacy_analytics_body,
		},
		{
			heading: m.privacy_speed_heading,
			body: m.privacy_speed_body,
		},
		{
			heading: m.privacy_transfer_heading,
			body: m.privacy_transfer_body,
		},
		{
			heading: m.privacy_rights_heading,
			body: m.privacy_rights_body,
		},
	];
</script>

<SeoHead title="{m.privacy_title()} — {m.app_name()}" description={m.privacy_local_heading()} />

<article class="card-shell prose-card">
	<header>
		<h1 class="text-2xl font-semibold text-ty-primary">{m.privacy_title()}</h1>
		<p class="mt-text-2xs text-xs text-ty-silent">
			{m.privacy_updated({
				date: updated,
			})}
		</p>
	</header>

	<section class="mt-text-2xl">
		<h2 class="prose-heading">{m.privacy_controller_heading()}</h2>
		<p>{m.privacy_controller_body()}</p>
		<p class="mt-text-xs">
			{OPERATOR.name}<br />
			{OPERATOR.email}
		</p>
	</section>

	{#each sections as section (section.heading)}
		<section class="mt-text-2xl">
			<h2 class="prose-heading">{section.heading()}</h2>
			<p>{section.body()}</p>
		</section>
	{/each}
</article>
