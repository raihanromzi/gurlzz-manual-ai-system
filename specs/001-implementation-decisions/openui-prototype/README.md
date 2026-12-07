# OpenUI prototype (Task 17a, synthetic)

Node-side check of OpenUI Lang parsing with a synthetic report library. It does **not** render Svelte
output, does not test accessibility or reduced motion, and does not make a live browser network trace.

Reproduce (outside the project, so no OpenUI package enters `frontend/`):

```bash
mkdir openui-17a && cd openui-17a && npm init -y
OPENUI_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1 npm install @openuidev/lang-core@0.4.1 zod@4 --no-audit --no-fund
cp /path/to/prototype.mjs . && node prototype.mjs
```

Versions used on 2026-12-07: `@openuidev/svelte-lang` 0.4.2 (scanned only), `@openuidev/lang-core` 0.4.1, `zod` 4.
Result: `result.json`. Valid output gives no errors. A wrong type gives `type-mismatch`, an unknown component
gives `unknown-component`, and truncated input gives `incomplete` with missing-required errors. An
instruction inside a title is parsed as data. No `fetch` call was made.

Install telemetry: the first install of `@openuidev/svelte-lang` in this session ran with telemetry on
(one ping to PostHog). Use the opt-out above for every install.
