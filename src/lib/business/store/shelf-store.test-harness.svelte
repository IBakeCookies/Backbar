<script lang="ts">
	// Test-only host: the store loads in onMount, which needs a component.
	import { ShelfStore } from '#lib/business/store/shelf-store.svelte.ts';

	let {
		onstore,
		reportStorageError,
	}: {
		onstore: (store: ShelfStore) => void;
		reportStorageError: () => void;
	} = $props();

	// svelte-ignore state_referenced_locally -- deliberate one-shot handoff
	onstore(new ShelfStore(reportStorageError));
</script>
