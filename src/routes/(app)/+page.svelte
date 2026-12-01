<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
</script>

<svelte:head><title>{m.app_name()}</title></svelte:head>

<section class="card-shell p-box-md sm:p-box-xl">
	<h1 class="text-2xl font-semibold text-ty-primary">{m.app_name()}</h1>
	<p class="mt-text-xs text-sm leading-relaxed">{m.home_intro()}</p>
</section>
