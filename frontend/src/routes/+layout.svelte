<script lang="ts">
	import '../app.css';
	let { children } = $props();
</script>

<main class="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 p-4 md:p-6">
	{@render children()}
</main>
