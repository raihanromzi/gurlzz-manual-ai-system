<script lang="ts">
	import { untrack } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';

	let { enabled, anchor }: { enabled: boolean; anchor: string | null } = $props();
	// The form starts from the saved values; later saves reload the page data.
	let draftEnabled = $state(untrack(() => enabled));
	let draftAnchor = $state(untrack(() => anchor ?? ''));
	let error = $state('');
	let busy = $state(false);

	async function save() {
		busy = true;
		error = '';
		try {
			const res = await fetch('/api/reminders/settings', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ enabled: draftEnabled, anchor: draftAnchor || null })
			});
			if (!res.ok) throw new Error((await res.text()) || `Save failed (${res.status}).`);
			await invalidateAll();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Save failed.';
		} finally {
			busy = false;
		}
	}
</script>

<Card.Root class="w-full">
	<Card.Header>
		<Card.Title>Chat export reminder</Card.Title>
		<Card.Description>
			Reminds you to export a chat by hand every 14 days, from the day you choose. Off until you
			turn it on. It stops after you upload an export and needs active consent.
		</Card.Description>
	</Card.Header>
	<Card.Content class="flex flex-col gap-4 text-sm">
		{#if error}
			<Alert.Root variant="destructive"><Alert.Description>{error}</Alert.Description></Alert.Root>
		{/if}
		<label class="flex items-center gap-2">
			<input type="checkbox" bind:checked={draftEnabled} />
			Remind me every 14 days
		</label>
		<div class="flex flex-col gap-2">
			<Label for="reminder-anchor">First export day</Label>
			<Input id="reminder-anchor" type="date" bind:value={draftAnchor} />
		</div>
		<div>
			<Button onclick={save} disabled={busy}>Save reminder settings</Button>
		</div>
	</Card.Content>
</Card.Root>
