import { z } from 'zod';
import { defineComponent, createLibrary } from '@openuidev/svelte-lang';
import Report from './Report.svelte';
import Metric from './Metric.svelte';

export const library = createLibrary({
  root: 'Report',
  components: [
    defineComponent({
      name: 'Report',
      description: 'A report with a title, period and sections',
      props: z.object({ title: z.string(), period: z.string(), sections: z.array(z.any()) }),
      component: Report
    }),
    defineComponent({
      name: 'Metric',
      description: 'One metric with its sample size',
      props: z.object({ label: z.string(), value: z.number(), days: z.number().int() }),
      component: Metric
    })
  ]
});
