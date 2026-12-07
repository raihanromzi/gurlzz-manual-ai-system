<script lang="ts">
	import * as Alert from '#lib/components/ui/alert/index.js';

	let { messages }: { messages: string[] } = $props();
</script>

{#each messages as message (message)}
	<Alert.Root>
		<Alert.Description>{message}</Alert.Description>
	</Alert.Root>
{/each}
