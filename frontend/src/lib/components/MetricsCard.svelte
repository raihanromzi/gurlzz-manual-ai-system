<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import type { diaryMetrics } from '#lib/server/analysis/diary-metrics.js';

	let { metrics }: { metrics: ReturnType<typeof diaryMetrics> } = $props();
</script>

<Card.Root class="w-full">
	<Card.Header>
		<Card.Title>Your diary metrics</Card.Title>
		<Card.Description>
			From your own diary only. Each number shows how many days it is based on. Missing days are not
			counted as zero.
		</Card.Description>
	</Card.Header>
	<Card.Content class="flex flex-col gap-3 text-sm">
		{#if metrics.entries === 0}
			<p class="text-muted-foreground">No diary entries yet.</p>
		{:else}
			<p>
				Mood mean: {metrics.meanMood === null
					? 'not shown (too few scored days)'
					: `${metrics.meanMood} of 5`}. Scored days: {metrics.moodDays}. Confidence: {metrics.confidence}.
				Missing days: {metrics.missingDays}.
			</p>
			<ul class="flex flex-col gap-1">
				{#each metrics.weekly as week (week.week)}
					<li>
						{week.week}: {week.entries} entries, {week.moodDays} scored,
						{week.meanMood === null ? 'no mean' : `mean ${week.meanMood}`}, confidence {week.confidence}
					</li>
				{/each}
			</ul>
			{#if metrics.feelings.length}
				<p>Feelings: {metrics.feelings.map((f) => `${f.feeling} (${f.days})`).join(', ')}.</p>
			{/if}
		{/if}
	</Card.Content>
</Card.Root>
