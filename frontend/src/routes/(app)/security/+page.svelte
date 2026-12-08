<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let confirmingId = $state<string | null>(null);
	let busyId = $state<string | null>(null);
	let message = $state('');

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

<section>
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
			<ul class="divide-border flex flex-col divide-y">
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
</section>
