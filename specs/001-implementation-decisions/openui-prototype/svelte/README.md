# Svelte renderer prototype (OpenUI, synthetic, Task 17a)

Renders synthetic OpenUI Lang with the real `<Renderer>` from `@openuidev/svelte-lang`. Components
`Report` and `Metric` are synthetic. Pinned in `package-lock.json`: `@openuidev/svelte-lang` 0.4.2,
`@openuidev/lang-core` 0.4.1, `svelte` 5.60.2, `vite` 6.4.6, `zod` 4.6.7.

Reproduce outside the project (telemetry off for every install):

```bash
OPENUI_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1 npm ci
npx vite build && npx vite preview --host 127.0.0.1 --port 4173
# open http://127.0.0.1:4173/?case=valid  (also wrongType, unknownComponent, truncated, injectedInstruction)
```

Checked in the built-in browser on 2026-12-07:

| Case | Rendered | Notes |
| :-- | :-- | :-- |
| valid | title, period, metric line | accessibility tree: heading, labelled region, text in order |
| wrongType | title and period only | metric with a string value is dropped |
| unknownComponent | title and period only | `Chart` is not in the library, so it is dropped |
| truncated | nothing | streamed text with no complete root is not shown |
| injectedInstruction | title with the instruction text, period | the text is shown as data and nothing is acted on |

Network: every request was to `127.0.0.1:4173` (the page and its one script). No telemetry or other host.
Console: no messages. Reduced motion: the prototype has no animation, so there is nothing to reduce.

Keyboard pass (2026-12-07, F-79): the valid case has no focusable controls. Tab moved focus nowhere, so every
keyboard path is trivially met, and the interactive tree is empty. Screen-reader pass: not run; it needs a real
assistive technology (VoiceOver), which the build cannot drive. Not done: the animated landing page and a Svelte
autofixer run (this scratch prototype is not project code).
