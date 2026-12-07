<script lang="ts">
	import { invalidateAll } from '$app/navigation';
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

{#snippet stat(label: string, value: string | number, hint: string)}
	<Card.Root>
		<Card.Content class="flex flex-col gap-1 p-4">
			<p class="text-muted-foreground text-xs uppercase">{label}</p>
			<p class="font-mono text-2xl font-semibold">{value}</p>
			<p class="text-muted-foreground text-xs">{hint}</p>
		</Card.Content>
	</Card.Root>
{/snippet}

<header class="flex flex-col gap-1">
	<h1 class="text-2xl font-semibold">Hermes dashboard</h1>
	<p class="text-muted-foreground text-sm">
		Synthetic data only. Real chat exports, diary entries and photos are not accepted yet.
	</p>
</header>

<ReminderCard messages={data.reminders} />

<section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Overview">
	{@render stat('Her consent', data.consent.state, 'Collection and analysis')}
	{@render stat('Diary days', data.metrics.entries, 'Days with an entry')}
	{@render stat('Photos', data.photos.length, 'Saved in the vault')}
	{@render stat('Reports', data.reports.length, 'Monthly, quarterly, yearly')}
</section>

<div class="grid gap-6 xl:grid-cols-3">
	<div class="flex flex-col gap-6 xl:col-span-2">
		<DiaryCard entry={data.diary} />
		<MetricsCard metrics={data.metrics} />
		<PhotoAlbum photos={data.photos} />
		<ReportsCard reports={data.reports} />
	</div>

	<div class="flex flex-col gap-6">
		<Card.Root>
			<Card.Header>
				<Card.Title>Her data</Card.Title>
				<Card.Description>
					Stopping blocks new collection and analysis. It deletes nothing, and your diary is never
					affected.
				</Card.Description>
			</Card.Header>
			<Card.Content class="flex flex-col gap-5">
				{#if consentError}
					<Alert.Root variant="destructive">
						<Alert.Description>{consentError}</Alert.Description>
					</Alert.Root>
				{/if}

				<div class="flex flex-col gap-2">
					<p class="text-sm">
						Consent: <strong>{data.consent.state}</strong>
					</p>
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

				<fieldset class="flex flex-col gap-2 border-t pt-5">
					<legend class="text-sm font-medium">Delete</legend>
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
							{scope.length === 1 ? 'category' : 'categories'} now? This cannot be undone. Copies held
							by providers are not reached.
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
					<div class="border-t pt-4 text-sm">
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

		<ReminderSettingsCard
			enabled={data.reminderSettings.enabled}
			anchor={data.reminderSettings.anchor}
		/>

		<ChatImport />

		<Card.Root>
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
				<ul class="flex flex-col divide-y">
					{#each data.passkeys as passkey (passkey.id)}
						<li class="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
							<div>
								<p class="text-sm">{passkey.label}</p>
								<p class="text-muted-foreground text-xs">
									Added {new Date(passkey.createdAt).toLocaleString()}
								</p>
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
	</div>
</div>
