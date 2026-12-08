<script lang="ts">
	import ChatImport from '#lib/components/ChatImport.svelte';
	import ReminderSettingsCard from '#lib/components/ReminderSettingsCard.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<section class="grid gap-4 xl:grid-cols-2">
	<ChatImport />
	<ReminderSettingsCard
		enabled={data.reminderSettings.enabled}
		anchor={data.reminderSettings.anchor}
	/>
</section>
