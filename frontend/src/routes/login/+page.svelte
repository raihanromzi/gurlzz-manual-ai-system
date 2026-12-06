<script lang="ts">
	import { goto } from '$app/navigation';
	import { startAuthentication } from '@simplewebauthn/browser';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Alert from '#lib/components/ui/alert/index.js';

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
			const optionsRes = await fetch('/api/auth/login/options', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: '{}'
			});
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

<Card.Root class="w-full">
	<Card.Header>
		<Card.Title class="text-xl font-semibold">Sign in</Card.Title>
		<Card.Description>Use one of your passkeys. Synthetic data only.</Card.Description>
	</Card.Header>
	<Card.Content class="flex flex-col gap-4">
		{#if message}
			<Alert.Root variant="destructive">
				<Alert.Description>{message}</Alert.Description>
			</Alert.Root>
		{/if}
		<Button class="w-full" onclick={signIn} disabled={busy}>Sign in with passkey</Button>
	</Card.Content>
</Card.Root>
