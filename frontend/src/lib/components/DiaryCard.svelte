<script lang="ts">
	import { untrack } from 'svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { FEELINGS } from '#lib/diary-feelings.js';

	type Entry = {
		date: string;
		mood: number | null;
		feelings: string[];
		body: string;
		version: string;
	};
	let { entry }: { entry: Entry } = $props();

	// Local copy of what the owner is editing. `version` is what was last read or saved.
	// Seeded once from the day's entry: this is the edit buffer, not a live copy of the prop.
	let mood = $state<number | null>(untrack(() => entry.mood));
	let feelings = $state<string[]>(untrack(() => entry.feelings));
	let text = $state(untrack(() => entry.body));
	let version = $state(untrack(() => entry.version));
	let status = $state<'idle' | 'saving' | 'saved' | 'error'>('idle');
	let message = $state('');
	let timer: ReturnType<typeof setTimeout> | undefined;

	function toggleFeeling(f: string) {
		feelings = feelings.includes(f) ? feelings.filter((x) => x !== f) : [...feelings, f];
		changed();
	}

	/** Autosave after a short pause. Each change restarts the timer. */
	function changed() {
		status = 'idle';
		clearTimeout(timer);
		timer = setTimeout(save, 800);
	}

	async function save() {
		status = 'saving';
		message = '';
		try {
			const res = await fetch(`/api/diary/${entry.date}`, {
				method: 'PUT',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ mood, feelings, body: text, version })
			});
			const json = await res.json().catch(() => null);
			if (!res.ok) throw new Error(json?.message ?? `Save failed (${res.status}).`);
			version = json.version;
			status = 'saved';
		} catch (err) {
			status = 'error';
			message = err instanceof Error ? err.message : 'Save failed.';
		}
	}
</script>

<Card.Root class="w-full">
	<Card.Header>
		<Card.Title>Diary: {entry.date}</Card.Title>
		<Card.Description>
			Your own notes. Saved to the vault as you type. Never part of a chat deletion.
		</Card.Description>
	</Card.Header>
	<Card.Content class="flex flex-col gap-3">
		{#if status === 'error'}
			<Alert.Root variant="destructive">
				<Alert.Description>
					{message}. Your text is still here; edit again to retry.
				</Alert.Description>
			</Alert.Root>
		{/if}

		<fieldset class="flex flex-col gap-2">
			<legend class="text-sm font-medium">Mood (1 low, 5 high)</legend>
			<div class="flex gap-2">
				{#each [1, 2, 3, 4, 5] as n (n)}
					<Button
						variant={mood === n ? 'default' : 'outline'}
						size="sm"
						aria-pressed={mood === n}
						onclick={() => {
							mood = mood === n ? null : n;
							changed();
						}}
					>
						{n}
					</Button>
				{/each}
			</div>
		</fieldset>

		<fieldset class="flex flex-col gap-2">
			<legend class="text-sm font-medium">Feelings</legend>
			<div class="grid grid-cols-2 gap-2">
				{#each FEELINGS as f (f)}
					<label class="flex items-center gap-2 text-sm">
						<Checkbox checked={feelings.includes(f)} onCheckedChange={() => toggleFeeling(f)} />
						{f}
					</label>
				{/each}
			</div>
		</fieldset>

		<label class="flex flex-col gap-1 text-sm">
			Notes
			<Textarea class="min-h-32" maxlength={20000} bind:value={text} oninput={changed} />
		</label>

		<p class="text-muted-foreground text-xs" aria-live="polite">
			{status === 'saving' ? 'Saving…' : status === 'saved' ? 'Saved' : ''}
		</p>
	</Card.Content>
</Card.Root>
