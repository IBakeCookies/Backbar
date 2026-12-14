<script lang="ts">
	import * as m from '#lib/paraglide/messages.js';
	import SeoHead from '#lib/presentation/component/seo-head.svelte';
	import { OPERATOR } from '#lib/presentation/utils/operator.ts';
</script>

<SeoHead title="{m.imprint_title()} — {m.app_name()}" description={m.imprint_ddg_heading()} />

<article class="card-shell prose-card">
	<h1 class="text-2xl font-semibold text-ty-primary">{m.imprint_title()}</h1>

	<section class="mt-text-2xl">
		<h2 class="prose-heading">{m.imprint_ddg_heading()}</h2>
		<p>{OPERATOR.name}</p>
	</section>

	<section class="mt-text-2xl">
		<h2 class="prose-heading">{m.imprint_contact_heading()}</h2>
		<p>
			<a
				href="mailto:{OPERATOR.email}"
				class="underline decoration-ty-ghost underline-offset-4 transition-colors hover:text-ty-primary"
			>
				{OPERATOR.email}
			</a>
		</p>
	</section>
</article>
