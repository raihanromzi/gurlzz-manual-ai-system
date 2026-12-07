<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { startRegistration } from '@simplewebauthn/browser';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Alert from '#lib/components/ui/alert/index.js';

	type Status = { passkeys: number; maxPasskeys: number; authenticated: boolean };

	let status = $state<Status | null>(null);
	let setupToken = $state('');
	let message = $state('');
	let error = $state(false);
	let busy = $state(false);

	async function failure(res: Response): Promise<string> {
		const body = await res.json().catch(() => null);
		return body?.message ?? `Request failed (${res.status}).`;
	}

	async function loadStatus() {
		status = (await (await fetch('/api/auth/status')).json()) as Status;
	}

	onMount(loadStatus);

	async function register() {
		busy = true;
		message = '';
		error = false;
		try {
			const optionsRes = await fetch('/api/auth/register/options', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ setupToken: setupToken.trim() })
			});
			if (!optionsRes.ok) throw new Error(await failure(optionsRes));
			const options = await optionsRes.json();
			const response = await startRegistration({ optionsJSON: options });
			const verifyRes = await fetch('/api/auth/register/verify', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					challenge: options.challenge,
					response,
					setupToken: setupToken.trim()
				})
			});
			if (!verifyRes.ok) throw new Error(await failure(verifyRes));
			await loadStatus();
			const count = status?.passkeys ?? 0;
			const max = status?.maxPasskeys ?? 2;
			message = `Passkey saved. ${count} of ${max} registered.`;
			if (count >= max) await goto('/');
		} catch (err) {
			error = true;
			message = err instanceof Error ? err.message : 'Registration failed.';
		} finally {
			busy = false;
		}
	}
</script>

<div class="flex min-h-screen items-center justify-center p-6">
	<Card.Root class="w-full max-w-md">
		<Card.Header>
			<Card.Title class="text-xl font-semibold">Set up passkeys</Card.Title>
			<Card.Description>
				Register two passkeys on two devices. The second one is the recovery method: if you lose one
				device, the other still signs you in.
			</Card.Description>
		</Card.Header>
		<Card.Content class="flex flex-col gap-4">
			{#if status}
				<p class="text-sm text-muted-foreground">
					{status.passkeys} of {status.maxPasskeys} registered.
				</p>
				{#if status.passkeys < status.maxPasskeys}
					{#if !status.authenticated}
						<div class="flex flex-col gap-2">
							<Label for="setup-token">Setup token</Label>
							<Input
								id="setup-token"
								type="password"
								autocomplete="off"
								spellcheck="false"
								bind:value={setupToken}
							/>
							<p class="text-xs text-muted-foreground">
								Copy it from the token file named in the server log. Paste it without extra spaces.
							</p>
						</div>
					{/if}
					<Button class="w-full" onclick={register} disabled={busy}>Register a passkey</Button>
				{:else}
					<p class="text-sm">Setup is complete. <a class="underline" href="/login">Sign in</a>.</p>
				{/if}
			{/if}
			{#if message}
				<Alert.Root variant={error ? 'destructive' : 'default'}>
					<Alert.Description>{message}</Alert.Description>
				</Alert.Root>
			{/if}
		</Card.Content>
	</Card.Root>
</div>
