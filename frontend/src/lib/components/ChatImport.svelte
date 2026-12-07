<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Alert from '#lib/components/ui/alert/index.js';

	type Result = {
		messages: number;
		imported: number;
		duplicates: number;
		media: number;
		skippedLines: number;
		alreadyImported: boolean;
	};

	let file = $state<File | null>(null);
	let busy = $state(false);
	let error = $state('');
	let result = $state<Result | null>(null);

	async function submit() {
		if (!file) return;
		busy = true;
		error = '';
		result = null;
		try {
			// The body is the raw file. The server ignores the file name.
			const res = await fetch('/api/chats/import', {
				method: 'POST',
				headers: { 'content-type': 'application/octet-stream' },
				body: file
			});
			const json = await res.json().catch(() => null);
			if (!res.ok) throw new Error(json?.message ?? `Request failed (${res.status}).`);
			result = json as Result;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Import failed.';
		} finally {
			busy = false;
		}
	}
</script>

<Card.Root class="w-full">
	<Card.Header>
		<Card.Title>Import a chat export</Card.Title>
		<Card.Description>
			Text-only WhatsApp export, exported by hand (Android or iOS). Up to 5 MB. Attachments are not
			stored. Messages already in the vault are skipped.
		</Card.Description>
	</Card.Header>
	<Card.Content class="flex flex-col gap-3">
		{#if error}
			<Alert.Root variant="destructive">
				<Alert.Description>{error}</Alert.Description>
			</Alert.Root>
		{/if}
		<input
			type="file"
			accept=".txt,text/plain"
			class="text-sm"
			onchange={(e) => {
				file = e.currentTarget.files?.[0] ?? null;
				result = null;
			}}
		/>
		<div>
			<Button disabled={!file || busy} onclick={submit}>Import</Button>
		</div>
		{#if result}
			<p class="text-sm">
				{result.alreadyImported ? 'This export was imported before.' : 'Imported.'}
				{result.imported} new, {result.duplicates} already in the vault, {result.media} with attachments
				(not stored), {result.skippedLines} lines skipped.
			</p>
		{/if}
	</Card.Content>
</Card.Root>
