<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import type { SavedReport } from '#lib/server/reports/list.js';

	let { reports }: { reports: SavedReport[] } = $props();
</script>

<Card.Root class="w-full">
	<Card.Header>
		<Card.Title>Reports</Card.Title>
		<Card.Description>
			Saved monthly, quarterly and yearly reports, shown as plain text. Reports are written only
			while consent is active.
		</Card.Description>
	</Card.Header>
	<Card.Content class="flex flex-col gap-4">
		{#each reports as report (report.kind + report.period)}
			<article class="flex flex-col gap-1">
				<h3 class="text-sm font-semibold">{report.kind} · {report.period}</h3>
				<pre
					class="max-h-96 overflow-auto border p-3 text-sm whitespace-pre-wrap">{report.text}</pre>
			</article>
		{:else}
			<p class="text-sm text-muted-foreground">The first report appears after its period ends.</p>
		{/each}
	</Card.Content>
</Card.Root>
