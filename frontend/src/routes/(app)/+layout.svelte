<script lang="ts">
	import { page } from '$app/state';
	let { children } = $props();

	const sections = [
		{ href: '#overview', label: 'Overview' },
		{ href: '#diary', label: 'Diary' },
		{ href: '#chats', label: 'Chats' },
		{ href: '#photos', label: 'Photos' },
		{ href: '#reports', label: 'Reports' },
		{ href: '#her-data', label: 'Her data' },
		{ href: '#security', label: 'Security' }
	];

	const consent = $derived(page.data.consent?.state ?? 'unknown');
</script>

<div class="flex min-h-screen bg-background">
	<aside
		class="border-border bg-card sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r md:flex"
	>
		<div class="border-border border-b px-5 py-4">
			<p class="text-primary text-lg font-semibold">Hermes</p>
			<p class="text-muted-foreground text-xs">Private dashboard</p>
		</div>
		<nav class="flex flex-col gap-1 p-3" aria-label="Sections">
			{#each sections as item (item.href)}
				<a
					href={item.href}
					class="text-muted-foreground hover:bg-accent hover:text-foreground px-3 py-2 text-sm"
				>
					{item.label}
				</a>
			{/each}
		</nav>
		<p class="text-muted-foreground mt-auto border-t border-border p-5 text-xs">
			Synthetic data only.
		</p>
	</aside>

	<div class="flex min-w-0 flex-1 flex-col">
		<header class="border-border bg-background sticky top-0 z-10 border-b">
			<div class="flex items-center justify-between gap-4 px-6 py-3">
				<nav class="flex gap-1 overflow-x-auto md:hidden" aria-label="Sections">
					{#each sections as item (item.href)}
						<a href={item.href} class="text-muted-foreground px-2 py-1 text-sm whitespace-nowrap">
							{item.label}
						</a>
					{/each}
				</nav>
				<p class="text-muted-foreground hidden text-sm md:block">Dashboard</p>
				<p class="flex items-center gap-2 text-xs uppercase">
					<span class="text-muted-foreground">Her consent</span>
					<span
						class={consent === 'active'
							? 'text-[#0ecb81] font-semibold'
							: 'text-muted-foreground font-semibold'}
					>
						{consent}
					</span>
				</p>
			</div>
		</header>

		<div class="mx-auto flex w-full max-w-6xl flex-col gap-10 p-6">
			{@render children()}
		</div>
	</div>
</div>
