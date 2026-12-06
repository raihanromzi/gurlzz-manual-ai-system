<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { startRegistration } from '@simplewebauthn/browser';

	type Status = { passkeys: number; maxPasskeys: number; authenticated: boolean };

	let status = $state<Status | null>(null);
	let setupToken = $state('');
	let message = $state('');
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
		try {
			const optionsRes = await fetch('/api/auth/register/options', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ setupToken })
			});
			if (!optionsRes.ok) throw new Error(await failure(optionsRes));
			const options = await optionsRes.json();
			const response = await startRegistration({ optionsJSON: options });
			const verifyRes = await fetch('/api/auth/register/verify', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ challenge: options.challenge, response, setupToken })
			});
			if (!verifyRes.ok) throw new Error(await failure(verifyRes));
			await loadStatus();
			message = `Passkey saved. ${status?.passkeys ?? 0} of ${status?.maxPasskeys ?? 2} registered.`;
			if ((status?.passkeys ?? 0) >= (status?.maxPasskeys ?? 2)) await goto('/');
		} catch (err) {
			message = err instanceof Error ? err.message : 'Registration failed.';
		} finally {
			busy = false;
		}
	}
</script>

<h1>Set up passkeys</h1>
<p>
	Register two passkeys on two devices. The second one is the recovery method: if you lose one
	device, the other still signs you in.
</p>
{#if status}
	<p>{status.passkeys} of {status.maxPasskeys} registered.</p>
	{#if status.passkeys < status.maxPasskeys}
		{#if !status.authenticated}
			<label>
				Setup token (from the file named in the server log)
				<input type="password" autocomplete="off" bind:value={setupToken} />
			</label>
		{/if}
		<button type="button" onclick={register} disabled={busy}>Register a passkey</button>
	{:else}
		<p>Setup is complete. <a href="/login">Sign in</a>.</p>
	{/if}
{/if}
{#if message}
	<p role="alert">{message}</p>
{/if}
