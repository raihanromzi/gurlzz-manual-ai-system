<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const LABELS: Record<string, string> = {
		vault_chats: 'Chats in the vault',
		diary: 'Diary entries',
		photos: 'Photos',
		raw_exports: 'Raw exports',
		vault_history: 'Vault git history',
		analysis_reports: 'Analysis reports',
		honcho_memory: 'Honcho memory',
		hermes_memory: 'Hermes memory files',
		hermes_logs: 'Hermes logs',
		trash: 'Vault trash'
	};

	type Report = {
		results: { label: string; outcome: string; files: number }[];
	};

	let busy = $state(false);
	let kind = $state<'full' | 'partial'>('full');
	let picked = $state<string[]>([]);
	let alsoStop = $state(true);
	let confirmingDelete = $state(false);
	let report = $state<Report | null>(null);
	let consentError = $state('');

	const canStop = $derived(data.consent.state === 'active');
	const canAgree = $derived(data.consent.state !== 'active');
	const scope = $derived(kind === 'full' ? data.categories : picked);
	const canDelete = $derived(scope.length > 0 && !busy);

	function toggle(category: string) {
		picked = picked.includes(category)
			? picked.filter((c) => c !== category)
			: [...picked, category];
		confirmingDelete = false;
	}

	async function post(url: string, body: unknown) {
		const res = await fetch(url, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body)
		});
		const json = await res.json().catch(() => null);
		if (!res.ok) throw new Error(json?.message ?? `Request failed (${res.status}).`);
		return json;
	}

	async function agree() {
		busy = true;
		consentError = '';
		try {
			await post('/api/consent/agree', { version: data.consentTextVersion });
			await invalidateAll();
		} catch (err) {
			consentError = err instanceof Error ? err.message : 'Recording the agreement failed.';
		} finally {
			busy = false;
		}
	}

	async function stop() {
		busy = true;
		consentError = '';
		try {
			await post('/api/consent/stop', {});
			await invalidateAll();
		} catch (err) {
			consentError = err instanceof Error ? err.message : 'Stop failed.';
		} finally {
			busy = false;
		}
	}

	async function deleteData() {
		busy = true;
		consentError = '';
		report = null;
		try {
			const json = await post('/api/consent/delete', {
				kind,
				categories: kind === 'partial' ? picked : undefined,
				alsoStop,
				confirm: true
			});
			report = json.report;
			confirmingDelete = false;
			picked = [];
			await invalidateAll();
		} catch (err) {
			consentError = err instanceof Error ? err.message : 'Deletion failed.';
		} finally {
			busy = false;
		}
	}
</script>

<section class="grid gap-4 xl:grid-cols-2">
	<Card.Root>
		<Card.Header>
			<Card.Title>Her data</Card.Title>
			<Card.Description>
				Stopping blocks new collection and analysis. It deletes nothing, and your diary is never
				affected.
			</Card.Description>
		</Card.Header>
		<Card.Content class="flex flex-col gap-4">
			{#if consentError}
				<Alert.Root variant="destructive">
					<Alert.Description>{consentError}</Alert.Description>
				</Alert.Root>
			{/if}

			<div class="flex flex-col gap-3">
				<div class="flex flex-wrap items-center gap-2">
					<Button disabled={!canAgree || busy} onclick={agree}>
						Record her agreement (text {data.consentTextVersion})
					</Button>
					<Button variant="outline" disabled={!canStop || busy} onclick={stop}>
						Stop collection
					</Button>
				</div>
				{#if !canAgree}
					<p class="text-muted-foreground text-xs">Agreement is already active.</p>
				{/if}
				{#if !canStop}
					<p class="text-muted-foreground text-xs">Collection is not active.</p>
				{/if}
			</div>

			{#if report}
				<div class="border-border border-t pt-4 text-sm">
					<p class="font-medium">Last deletion</p>
					<ul class="mt-2 flex flex-col gap-1">
						{#each report.results as r (r.label)}
							<li>
								{r.label}: {r.outcome.replace('_', ' ')}{r.files ? ` (${r.files} files)` : ''}
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Delete</Card.Title>
			<Card.Description>Choose what to delete. This cannot be undone.</Card.Description>
		</Card.Header>
		<Card.Content class="flex flex-col gap-4">
			<fieldset class="flex flex-col gap-2">
				<legend class="sr-only">What to delete</legend>
				<label class="flex items-center gap-2 text-sm">
					<input
						type="radio"
						class="accent-primary size-4"
						name="kind"
						value="full"
						bind:group={kind}
					/>
					Everything in the deletion list
				</label>
				<label class="flex items-center gap-2 text-sm">
					<input
						type="radio"
						class="accent-primary size-4"
						name="kind"
						value="partial"
						bind:group={kind}
					/>
					Only the categories I pick
				</label>
				{#if kind === 'partial'}
					<div class="ml-6 grid grid-cols-2 gap-2">
						{#each data.categories as category (category)}
							<label class="flex items-center gap-2 text-sm">
								<Checkbox
									checked={picked.includes(category)}
									onCheckedChange={() => toggle(category)}
								/>
								{LABELS[category] ?? category}
							</label>
						{/each}
					</div>
				{/if}
				<label class="flex items-center gap-2 text-sm">
					<Checkbox bind:checked={alsoStop} />
					Also stop collection
				</label>
			</fieldset>

			{#if confirmingDelete}
				<div class="border-destructive flex flex-col gap-3 rounded-lg border p-4">
					<p class="text-sm">
						Delete {scope.length}
						{scope.length === 1 ? 'category' : 'categories'} now? Copies held by providers are not reached.
					</p>
					<div class="flex gap-2">
						<Button variant="outline" size="sm" onclick={() => (confirmingDelete = false)}>
							Cancel
						</Button>
						<Button variant="destructive" size="sm" disabled={!canDelete} onclick={deleteData}>
							Confirm delete
						</Button>
					</div>
				</div>
			{:else}
				<Button
					variant="destructive"
					size="sm"
					class="w-fit"
					disabled={!canDelete}
					onclick={() => (confirmingDelete = true)}
				>
					Delete her data
				</Button>
			{/if}
		</Card.Content>
	</Card.Root>
</section>
