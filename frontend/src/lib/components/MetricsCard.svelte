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
	<Card.Content class="flex flex-col gap-5 text-sm">
		{#if metrics.entries === 0}
			<p class="text-muted-foreground">No diary entries yet.</p>
		{:else}
			<dl class="grid grid-cols-2 gap-4 sm:grid-cols-4">
				<div>
					<dt class="text-muted-foreground text-xs uppercase">Mood mean</dt>
					<dd class="font-mono text-lg font-semibold">
						{metrics.meanMood === null ? 'Not shown' : `${metrics.meanMood} of 5`}
					</dd>
					{#if metrics.meanMood === null}
						<dd class="text-muted-foreground text-xs">Too few scored days</dd>
					{/if}
				</div>
				<div>
					<dt class="text-muted-foreground text-xs uppercase">Scored days</dt>
					<dd class="font-mono text-lg font-semibold">{metrics.moodDays}</dd>
				</div>
				<div>
					<dt class="text-muted-foreground text-xs uppercase">Confidence</dt>
					<dd class="text-lg font-semibold capitalize">{metrics.confidence}</dd>
				</div>
				<div>
					<dt class="text-muted-foreground text-xs uppercase">Missing days</dt>
					<dd class="font-mono text-lg font-semibold">{metrics.missingDays}</dd>
				</div>
			</dl>

			<div class="border-t pt-4">
				<p class="text-muted-foreground mb-2 text-xs uppercase">By week</p>
				<ul class="divide-y">
					{#each metrics.weekly as week (week.week)}
						<li class="flex flex-wrap justify-between gap-2 py-2">
							<span class="font-mono">{week.week}</span>
							<span class="text-muted-foreground">
								{week.entries} entries, {week.moodDays} scored,
								{week.meanMood === null ? 'no mean' : `mean ${week.meanMood}`}, confidence
								{week.confidence}
							</span>
						</li>
					{/each}
				</ul>
			</div>

			{#if metrics.feelings.length}
				<p>
					<span class="text-muted-foreground">Feelings:</span>
					{metrics.feelings.map((f) => `${f.feeling} (${f.days})`).join(', ')}
				</p>
			{/if}
		{/if}
	</Card.Content>
</Card.Root>
