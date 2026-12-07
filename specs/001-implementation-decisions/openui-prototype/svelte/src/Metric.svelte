<script>
  let { props } = $props();
</script>
<p class="metric">{props.label}: {props.value} (based on {props.days} scored days)</p>
