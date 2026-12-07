<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	let { children } = $props();

	let current = $state('overview');
	const isCurrent = (href: string) => current === href.slice(1);
	const tone = (href: string) =>
		isCurrent(href)
			? 'bg-sidebar-accent text-sidebar-accent-foreground'
			: 'text-sidebar-foreground';

	onMount(() => {
		const hash = location.hash.slice(1);
		if (hash) current = hash;
		const targets = sections
			.map((s) => document.getElementById(s.href.slice(1)))
			.filter((el): el is HTMLElement => el !== null);
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) if (entry.isIntersecting) current = entry.target.id;
			},
			{ rootMargin: '-20% 0px -70% 0px' }
		);
		targets.forEach((el) => observer.observe(el));
		return () => observer.disconnect();
	});

	type Item = { href: string; label: string; icon: string };

	const sections: Item[] = [
		{ href: '#overview', label: 'Overview', icon: 'grid' },
		{ href: '#diary', label: 'Diary', icon: 'book' },
		{ href: '#chats', label: 'Chats', icon: 'chat' },
		{ href: '#photos', label: 'Photos', icon: 'image' },
		{ href: '#reports', label: 'Reports', icon: 'file' },
		{ href: '#her-data', label: 'Her data', icon: 'shield' },
		{ href: '#security', label: 'Security', icon: 'key' }
	];

	const currentLabel = $derived(
		sections.find((s) => s.href.slice(1) === current)?.label ?? 'Overview'
	);

	const consent = $derived(page.data.consent?.state ?? 'unknown');
	const diary = $derived(page.data.diary);
	const reminders: string[] = $derived(page.data.reminders ?? []);
	const latestReport = $derived(page.data.reports?.[0]);
	const passkeyCount = $derived(page.data.passkeys?.length ?? 0);
</script>

{#snippet icon(name: string)}
	<svg
		viewBox="0 0 24 24"
		class="size-4 shrink-0"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="square"
		aria-hidden="true"
	>
		{#if name === 'grid'}
			<rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect
				x="14"
				y="14"
				width="7"
				height="7"
			/><rect x="3" y="14" width="7" height="7" />
		{:else if name === 'book'}
			<path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z" />
		{:else if name === 'chat'}
			<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
		{:else if name === 'image'}
			<rect x="3" y="3" width="18" height="18" /><circle cx="9" cy="9" r="2" /><path
				d="m21 15-5-5L5 21"
			/>
		{:else if name === 'file'}
			<path d="M14 2H6v20h12V6z" /><path d="M14 2v4h4" />
		{:else if name === 'shield'}
			<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
		{:else}
			<circle cx="7.5" cy="15.5" r="3.5" /><path d="M10 13l10-10M17 6l3 3" />
		{/if}
	</svg>
{/snippet}

{#snippet today()}
	<section class="flex flex-col gap-2">
		<p class="text-muted-foreground text-xs uppercase">Today</p>
		<p class="font-mono text-lg">{diary?.date ?? '-'}</p>
		<p class="text-sm">
			Mood: {diary?.mood ?? 'not set'}
		</p>
		<p class="text-sm">Feelings: {diary?.feelings?.length ?? 0} selected</p>
		<a href="#diary" class="text-foreground $1 font-medium underline underline-offset-4">
			Open diary
		</a>
	</section>

	<section class="border-border flex flex-col gap-2 border-t pt-6">
		<p class="text-muted-foreground text-xs uppercase">Reminders</p>
		{#if reminders.length}
			<ul class="flex flex-col gap-2 text-sm">
				{#each reminders as text (text)}
					<li>{text}</li>
				{/each}
			</ul>
		{:else}
			<p class="text-muted-foreground text-sm">Nothing due.</p>
		{/if}
	</section>

	<section class="border-border flex flex-col gap-2 border-t pt-6">
		<p class="text-muted-foreground text-xs uppercase">Latest report</p>
		{#if latestReport}
			<p class="text-sm">{latestReport.kind} · {latestReport.period}</p>
			<a href="#reports" class="text-foreground $1 font-medium underline underline-offset-4">
				Read report
			</a>
		{:else}
			<p class="text-muted-foreground text-sm">The first report appears after its period ends.</p>
		{/if}
	</section>

	<section class="border-border flex flex-col gap-2 border-t pt-6">
		<p class="text-muted-foreground text-xs uppercase">Passkeys</p>
		<p class="text-sm">{passkeyCount} registered</p>
		<a href="#security" class="text-foreground $1 font-medium underline underline-offset-4">
			Manage
		</a>
	</section>
{/snippet}

<div class="bg-background text-foreground flex min-h-screen">
	<!-- Sidebar -->
	<aside
		class="border-border bg-sidebar sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r md:flex"
	>
		<div class="border-sidebar-border flex items-center gap-3 border-b px-5 py-4">
			<span
				class="bg-primary text-primary-foreground font-ui flex size-8 items-center justify-center rounded-lg font-semibold"
				aria-hidden="true"
			>
				H
			</span>
			<div>
				<p class="font-ui text-base font-semibold">Hermes</p>
				<p class="text-muted-foreground text-xs">Private dashboard</p>
			</div>
		</div>
		<nav class="flex flex-col gap-1 p-3" aria-label="Workspace">
			<p class="text-muted-foreground px-3 pt-2 pb-1 text-xs uppercase">Workspace</p>
			{#each sections.slice(0, 5) as item (item.href)}
				<a
					href={item.href}
					aria-current={isCurrent(item.href) ? 'location' : undefined}
					class={`flex items-center gap-3 px-3 py-2 text-sm hover:bg-sidebar-accent hover:text-sidebar-accent-foreground ${tone(item.href)}`}
				>
					{@render icon(item.icon)}
					{item.label}
				</a>
			{/each}
			<p class="text-muted-foreground px-3 pt-4 pb-1 text-xs uppercase">Settings</p>
			{#each sections.slice(5) as item (item.href)}
				<a
					href={item.href}
					aria-current={isCurrent(item.href) ? 'location' : undefined}
					class={`flex items-center gap-3 px-3 py-2 text-sm hover:bg-sidebar-accent hover:text-sidebar-accent-foreground ${tone(item.href)}`}
				>
					{@render icon(item.icon)}
					{item.label}
				</a>
			{/each}
		</nav>
	</aside>

	<div class="flex min-w-0 flex-1 flex-col">
		<!-- Top bar -->
		<header
			class="border-border bg-background sticky top-0 z-10 flex flex-col gap-2 border-b px-6 py-3 md:flex-row md:items-center md:justify-between md:gap-4"
		>
			<div class="flex items-center justify-between gap-4 md:flex-1">
				<p class="text-sm">
					<span class="text-muted-foreground">Hermes /</span>
					{currentLabel}
				</p>
				<p class="font-mono text-xs">
					<span class="text-muted-foreground">Consent </span>
					<span class="inline-flex items-center gap-1.5">
						<span
							class={`size-2 rounded-full ${consent === 'active' ? 'bg-primary' : 'bg-muted-foreground'}`}
							aria-hidden="true"
						></span>
						{consent}
					</span>
				</p>
			</div>
			<nav class="flex min-w-0 overflow-x-auto md:hidden" aria-label="Sections">
				{#each sections as item (item.href)}
					<a
						href={item.href}
						aria-current={isCurrent(item.href) ? 'location' : undefined}
						class={`inline-flex min-h-11 items-center px-3 text-sm whitespace-nowrap ${tone(item.href)}`}
					>
						{item.label}
					</a>
				{/each}
			</nav>
		</header>

		<div class="flex min-w-0 flex-1">
			<main class="flex min-w-0 flex-1 flex-col gap-10 p-6">
				<!-- Today, shown in the main column below xl where the right panel is hidden -->
				<section
					class="border-border bg-card flex flex-col gap-6 border p-6 xl:hidden"
					aria-label="Today"
				>
					{@render today()}
				</section>
				{@render children()}
			</main>

			<!-- Right panel -->
			<aside
				class="border-border bg-card hidden w-72 shrink-0 flex-col gap-6 border-l p-6 xl:flex"
				aria-label="Today"
			>
				{@render today()}
			</aside>
		</div>
	</div>
</div>
