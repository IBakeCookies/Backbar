<script lang="ts">
	import * as m from '#lib/paraglide/messages.js';
	import SeoHead from '#lib/presentation/component/seo-head.svelte';
	import { OPERATOR } from '#lib/presentation/utils/operator.ts';
</script>

<SeoHead title="{m.contact_title()} — {m.app_name()}" description={m.contact_description()} />

<article class="card-shell prose-card">
	<h1 class="text-2xl font-semibold text-ty-primary">{m.contact_title()}</h1>

	<p class="mt-text-2xl">
		{m.contact_body({
			name: OPERATOR.name,
		})}
	</p>
	<p class="mt-text-xs">
		<a
			href="mailto:{OPERATOR.email}"
			class="underline decoration-ty-ghost underline-offset-4 transition-colors hover:text-ty-primary"
		>
			{OPERATOR.email}
		</a>
	</p>
</article>
