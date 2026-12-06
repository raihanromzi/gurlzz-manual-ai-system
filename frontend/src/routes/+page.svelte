<script lang="ts">
	import { syntheticFixtures } from '../lib/fixtures';

	const summary = syntheticFixtures.map((f) => ({ name: f.name, messages: f.messages.length }));
</script>

<h1>Hermes dashboard skeleton</h1>
<p>Synthetic data only. No real chat exports, diary entries, or photos.</p>
<ul>
	{#each summary as item (item.name)}
		<li>{item.name}: {item.messages} synthetic messages</li>
	{/each}
</ul>
