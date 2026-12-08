<script lang="ts">
	import type { PhotoMeta } from '#lib/server/photos/store.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';

	let { photos }: { photos: PhotoMeta[] } = $props();

	let added = $state<PhotoMeta[]>([]);
	let file = $state<File | null>(null);
	let date = $state(new Date().toLocaleDateString('en-CA'));
	let location = $state('');
	let caption = $state('');
	let busy = $state(false);
	let error = $state('');

	// Newest date first, then place. Photos added in this session show before the reload.
	const shown = $derived.by(() => {
		const seen = new Set<string>();
		const all = [...added, ...photos].filter((p) =>
			seen.has(p.id) ? false : (seen.add(p.id), true)
		);
		return all.sort((a, b) =>
			a.date === b.date ? a.location.localeCompare(b.location) : a.date < b.date ? 1 : -1
		);
	});

	async function upload() {
		if (!file) return;
		busy = true;
		error = '';
		try {
			const form = new FormData();
			form.append('photo', file);
			form.append('date', date);
			form.append('location', location);
			form.append('caption', caption);
			const res = await fetch('/api/photos', { method: 'POST', body: form });
			const json = await res.json().catch(() => null);
			if (!res.ok) throw new Error(json?.message ?? `Upload failed (${res.status}).`);
			added = [json as PhotoMeta, ...added];
			file = null;
			caption = '';
		} catch (err) {
			error = err instanceof Error ? err.message : 'Upload failed.';
		} finally {
			busy = false;
		}
	}
</script>

<Card.Root class="w-full">
	<Card.Header>
		<Card.Title>Photo album</Card.Title>
		<Card.Description>
			JPEG or PNG, up to 10 MB. Location and camera details are removed before saving. Photos stay
			in the vault and are never sent to a model.
		</Card.Description>
	</Card.Header>
	<Card.Content class="flex flex-col gap-4">
		{#if error}
			<Alert.Root variant="destructive">
				<Alert.Description>{error}</Alert.Description>
			</Alert.Root>
		{/if}
		<div class="grid gap-4 border-b pb-5 sm:grid-cols-2">
			<div class="flex flex-col gap-2 sm:col-span-2">
				<Label for="photo-file">Photo file</Label>
				<input
					id="photo-file"
					type="file"
					accept="image/jpeg,image/png"
					class="text-sm"
					onchange={(e) => (file = e.currentTarget.files?.[0] ?? null)}
				/>
			</div>
			<div class="flex flex-col gap-2">
				<Label for="photo-date">Date</Label>
				<Input id="photo-date" type="date" bind:value={date} />
			</div>
			<div class="flex flex-col gap-2">
				<Label for="photo-place">Place (optional)</Label>
				<Input id="photo-place" type="text" maxlength={120} bind:value={location} />
			</div>
			<div class="flex flex-col gap-2 sm:col-span-2">
				<Label for="photo-caption">Caption (optional)</Label>
				<Input id="photo-caption" type="text" maxlength={300} bind:value={caption} />
			</div>
			<div class="sm:col-span-2">
				<Button disabled={!file || busy} onclick={upload}>Add photo</Button>
			</div>
		</div>

		<div class="grid gap-4 sm:grid-cols-3">
			{#each shown as photo (photo.id)}
				<figure class="flex flex-col gap-2">
					<img
						src={`/api/photos/${photo.id}`}
						alt={photo.caption || 'Photo'}
						loading="lazy"
						class="aspect-square w-full rounded-lg object-cover"
					/>
					<figcaption class="text-sm">
						<p class="text-xs tabular-nums">
							{photo.date}{photo.location ? ` · ${photo.location}` : ''}
						</p>
						{#if photo.caption}<p class="text-muted-foreground">{photo.caption}</p>{/if}
					</figcaption>
				</figure>
			{:else}
				<p class="text-muted-foreground text-sm sm:col-span-3">
					No photos yet. Add one above to see it here.
				</p>
			{/each}
		</div>
	</Card.Content>
</Card.Root>
