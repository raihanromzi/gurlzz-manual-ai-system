<script>
  let { props, renderNode } = $props();
</script>
<section aria-labelledby="report-title" class="report">
  <h2 id="report-title">{props.title}</h2>
  <p>Period: {props.period}</p>
  {#each props.sections ?? [] as s}
    {@render renderNode(s)}
  {/each}
</section>
