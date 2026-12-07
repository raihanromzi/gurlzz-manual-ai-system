<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { syntheticFixtures } from '../lib/fixtures';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import ChatImport from '#lib/components/ChatImport.svelte';
	import PhotoAlbum from '#lib/components/PhotoAlbum.svelte';
	import DiaryCard from '#lib/components/DiaryCard.svelte';
	import MetricsCard from '#lib/components/MetricsCard.svelte';
	import ReportsCard from '#lib/components/ReportsCard.svelte';
	import ReminderCard from '#lib/components/ReminderCard.svelte';
	import ReminderSettingsCard from '#lib/components/ReminderSettingsCard.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const summary = syntheticFixtures.map((f) => ({ name: f.name, messages: f.messages.length }));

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

	let confirmingId = $state<string | null>(null);
	let busyId = $state<string | null>(null);
	let message = $state('');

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

	async function remove(id: string) {
		busyId = id;
		message = '';
		try {
			// Send a JSON content type, as the login page does, so the request is not refused.
			const res = await fetch(`/api/auth/passkeys/${encodeURIComponent(id)}`, {
				method: 'DELETE',
				headers: { 'content-type': 'application/json' },
				body: '{}'
			});
			if (!res.ok) {
				const body = await res.json().catch(() => null);
				message = body?.message ?? `Request failed (${res.status}).`;
				return;
			}
			confirmingId = null;
			await invalidateAll();
		} finally {
			busyId = null;
		}
	}
</script>

<h1 class="text-2xl font-semibold">Hermes dashboard</h1>
<p class="text-muted-foreground">
	Synthetic data only. No real chat exports, diary entries, or photos.
</p>
<ul>
	{#each summary as item (item.name)}
		<li>{item.name}: {item.messages} synthetic messages</li>
	{/each}
</ul>

<Card.Root class="w-full">
	<Card.Header>
		<Card.Title>Her data</Card.Title>
		<Card.Description>
			Consent: <strong>{data.consent.state}</strong>. Stop blocks new collection and analysis, and
			deletes nothing. Your diary is never affected.
		</Card.Description>
	</Card.Header>
	<Card.Content class="flex flex-col gap-4">
		{#if consentError}
			<Alert.Root variant="destructive">
				<Alert.Description>{consentError}</Alert.Description>
			</Alert.Root>
		{/if}

		<div>
			<Button disabled={!canAgree || busy} onclick={agree}>
				Record her agreement (text {data.consentTextVersion})
			</Button>
			{#if !canAgree}
				<span class="text-muted-foreground ml-2 text-xs">Agreement is already active.</span>
			{/if}
		</div>

		<div>
			<Button variant="outline" disabled={!canStop || busy} onclick={stop}>Stop collection</Button>
			{#if !canStop}
				<span class="text-muted-foreground ml-2 text-xs">Collection is not active.</span>
			{/if}
		</div>

		<fieldset class="flex flex-col gap-2">
			<legend class="font-medium">Delete</legend>
			<label class="flex items-center gap-2 text-sm">
				<input type="radio" name="kind" value="full" bind:group={kind} />
				Everything in the deletion list
			</label>
			<label class="flex items-center gap-2 text-sm">
				<input type="radio" name="kind" value="partial" bind:group={kind} />
				Only the categories I pick
			</label>
			{#if kind === 'partial'}
				<div class="ml-6 grid grid-cols-2 gap-2">
					{#each data.categories as category (category)}
						<label class="flex items-center gap-2 text-sm">
							<input
								type="checkbox"
								checked={picked.includes(category)}
								onchange={() => toggle(category)}
							/>
							{LABELS[category] ?? category}
						</label>
					{/each}
				</div>
			{/if}
			<label class="flex items-center gap-2 text-sm">
				<input type="checkbox" bind:checked={alsoStop} />
				Also stop collection
			</label>
		</fieldset>

		{#if confirmingDelete}
			<div class="flex flex-col gap-2">
				<p class="text-sm">
					Delete {scope.length}
					{scope.length === 1 ? 'category' : 'categories'} now? This cannot be undone. Provider-side copies
					are not reached.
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

		{#if report}
			<div class="text-sm">
				<p class="font-medium">Last deletion</p>
				<ul class="ml-4 list-disc">
					{#each report.results as r (r.label)}
						<li>{r.label}: {r.outcome.replace('_', ' ')}{r.files ? ` (${r.files} files)` : ''}</li>
					{/each}
				</ul>
			</div>
		{/if}
	</Card.Content>
</Card.Root>

<ReminderCard messages={data.reminders} />

<ReminderSettingsCard
	enabled={data.reminderSettings.enabled}
	anchor={data.reminderSettings.anchor}
/>

<DiaryCard entry={data.diary} />

<ChatImport />

<PhotoAlbum photos={data.photos} />

<MetricsCard metrics={data.metrics} />

<ReportsCard reports={data.reports} />

<Card.Root class="w-full">
	<Card.Header>
		<Card.Title>Passkeys</Card.Title>
		<Card.Description>
			Remove a lost or retired passkey. The last one cannot be removed.
		</Card.Description>
	</Card.Header>
	<Card.Content class="flex flex-col gap-3">
		{#if message}
			<Alert.Root variant="destructive">
				<Alert.Description>{message}</Alert.Description>
			</Alert.Root>
		{/if}
		<ul class="flex flex-col gap-3">
			{#each data.passkeys as passkey (passkey.id)}
				<li class="flex items-center justify-between gap-3">
					<div>
						<div>{passkey.label}</div>
						<div class="text-muted-foreground text-xs">
							Added {new Date(passkey.createdAt).toLocaleString()}
						</div>
					</div>
					{#if confirmingId === passkey.id}
						<div class="flex gap-2">
							<Button variant="outline" size="sm" onclick={() => (confirmingId = null)}>
								Cancel
							</Button>
							<Button
								variant="destructive"
								size="sm"
								disabled={busyId !== null}
								onclick={() => remove(passkey.id)}
							>
								Confirm remove
							</Button>
						</div>
					{:else}
						<Button
							variant="outline"
							size="sm"
							disabled={busyId !== null}
							onclick={() => {
								confirmingId = passkey.id;
								message = '';
							}}
						>
							Remove
						</Button>
					{/if}
				</li>
			{/each}
		</ul>
	</Card.Content>
</Card.Root>
