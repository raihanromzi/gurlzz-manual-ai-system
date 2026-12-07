<script lang="ts">
	import { goto } from '$app/navigation';
	import { startAuthentication } from '@simplewebauthn/browser';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';

	let message = $state('');
	let busy = $state(false);
	let username = $state('');
	let password = $state('');

	async function failure(res: Response): Promise<string> {
		const body = await res.json().catch(() => null);
		return body?.message ?? `Request failed (${res.status}).`;
	}

	async function signInWithPassword(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		message = '';
		try {
			const res = await fetch('/api/better-auth/sign-in/username', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ username, password })
			});
			if (!res.ok) throw new Error('Wrong username or password.');
			password = '';
			await goto('/');
		} catch (err) {
			message = err instanceof Error ? err.message : 'Sign-in failed.';
		} finally {
			busy = false;
		}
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

<div class="flex min-h-screen items-center justify-center p-6">
	<Card.Root class="w-full max-w-md">
		<Card.Header>
			<Card.Title class="text-xl font-semibold">Sign in</Card.Title>
			<Card.Description>
				Sign in with your username and password, or with a passkey.
			</Card.Description>
		</Card.Header>
		<Card.Content class="flex flex-col gap-4">
			{#if message}
				<Alert.Root variant="destructive">
					<Alert.Description>{message}</Alert.Description>
				</Alert.Root>
			{/if}
			<form class="flex flex-col gap-3" onsubmit={signInWithPassword}>
				<div class="flex flex-col gap-1">
					<Label for="username">Username</Label>
					<Input
						id="username"
						name="username"
						autocomplete="username"
						bind:value={username}
						required
					/>
				</div>
				<div class="flex flex-col gap-1">
					<Label for="password">Password</Label>
					<Input
						id="password"
						name="password"
						type="password"
						autocomplete="current-password"
						bind:value={password}
						required
					/>
				</div>
				<Button type="submit" class="w-full" disabled={busy}>Sign in</Button>
			</form>
			<div class="flex items-center gap-2 text-sm text-muted-foreground">
				<span class="h-px flex-1 bg-border"></span>or<span class="h-px flex-1 bg-border"></span>
			</div>
			<Button variant="outline" class="w-full" onclick={signIn} disabled={busy}>
				Sign in with passkey
			</Button>
		</Card.Content>
	</Card.Root>
</div>
