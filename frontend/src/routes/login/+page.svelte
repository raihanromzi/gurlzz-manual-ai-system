<script lang="ts">
	import { goto } from '$app/navigation';
	import { startAuthentication } from '@simplewebauthn/browser';

	let message = $state('');
	let busy = $state(false);

	async function failure(res: Response): Promise<string> {
		const body = await res.json().catch(() => null);
		return body?.message ?? `Request failed (${res.status}).`;
	}

	async function signIn() {
		busy = true;
		message = '';
		try {
			const optionsRes = await fetch('/api/auth/login/options', { method: 'POST' });
			if (!optionsRes.ok) throw new Error(await failure(optionsRes));
			const options = await optionsRes.json();
			const response = await startAuthentication({ optionsJSON: options });
			const verifyRes = await fetch('/api/auth/login/verify', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ challenge: options.challenge, response })
			});
			if (!verifyRes.ok) throw new Error(await failure(verifyRes));
			await goto('/');
		} catch (err) {
			message = err instanceof Error ? err.message : 'Sign-in failed.';
		} finally {
			busy = false;
		}
	}
</script>

<h1>Sign in</h1>
<p>Use one of your passkeys. Synthetic data only.</p>
<button type="button" onclick={signIn} disabled={busy}>Sign in with passkey</button>
{#if message}
	<p role="alert">{message}</p>
{/if}
