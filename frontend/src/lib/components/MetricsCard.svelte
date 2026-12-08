<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import type { diaryMetrics } from '#lib/server/analysis/diary-metrics.js';

	let { metrics }: { metrics: ReturnType<typeof diaryMetrics> } = $props();
</script>

<Card.Root class="w-full">
	<Card.Header>
		<Card.Title>Your diary metrics</Card.Title>
		<Card.Description>
			From your own diary only. Missing days are not counted as zero.
		</Card.Description>
	</Card.Header>
	<Card.Content class="flex flex-col gap-5 text-sm">
		{#if metrics.entries === 0}
			<p class="text-muted-foreground">No diary entries yet.</p>
		{:else}
			<dl class="grid grid-cols-2 gap-4">
				<div>
					<dt class="text-muted-foreground text-sm">Mood mean</dt>
					<dd class="text-lg font-semibold tabular-nums">
						{metrics.meanMood === null ? '–' : `${metrics.meanMood} of 5`}
					</dd>
					{#if metrics.meanMood === null}
						<dd class="text-muted-foreground text-xs">Too few scored days</dd>
					{/if}
				</div>
				<div>
					<dt class="text-muted-foreground text-sm">Scored days</dt>
					<dd class="text-lg font-semibold tabular-nums">{metrics.moodDays}</dd>
				</div>
				<div>
					<dt class="text-muted-foreground text-sm">Confidence</dt>
					<dd class="text-lg font-semibold capitalize tabular-nums">{metrics.confidence}</dd>
				</div>
				<div>
					<dt class="text-muted-foreground text-sm">Missing days</dt>
					<dd class="text-lg font-semibold tabular-nums">{metrics.missingDays}</dd>
				</div>
			</dl>

			{#if metrics.feelings.length}
				<p>
					<span class="text-muted-foreground">Feelings:</span>
					{metrics.feelings.map((f) => `${f.feeling} (${f.days})`).join(', ')}
				</p>
			{/if}
		{/if}
	</Card.Content>
</Card.Root>
