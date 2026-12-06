<script lang="ts">
	import '../app.css';
	let { children } = $props();
</script>

<main class="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
	{@render children()}
</main>
