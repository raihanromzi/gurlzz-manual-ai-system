# Animated report landing page: draft spec (Task 19 follow-up, 2026-12-07)

Status: **draft for owner review. Nothing is built.** Source constraints: `tasks/plan.md` (OpenUI task),
`docs/architecture.md` (reports, dashboard), `frontend/DESIGN.md` (Project Rules: Dashboard).

## 1. Purpose
Show a saved monthly, quarterly or yearly report as a readable page with a short entrance motion for each
section. The page is a view of a report that already exists in the vault. It adds no analysis.

## 2. Audience and privacy rules (must hold)
- Rendered only inside the authenticated dashboard (login required, bound to localhost). No public link,
  no export to a hosted service.
- The report text stays in the vault. The page reads the same file that `ReportsCard` reads (F-45).
- **Private coaching is never shown.** The page renders only the shared report file, never the
  `owner_private` critiques (F-42). A test must fail if a coaching fixture string appears in the page.
- Uncertainty is labelled: each metric shows its sample size and confidence (F-39).
- Photos are not part of the report page. Mr. Analytics cannot see photo metadata (owner decision).

## 3. Motion
- Each section fades and rises in once, on first load, for at most 600 ms. No looping, no parallax, no
  autoplay sound or video.
- **Reduced motion**: when `prefers-reduced-motion: reduce` is set, sections appear at once with no transition.
  The same test runs with that media query emulated.
- **Content never depends on motion.** Every section is in the DOM and readable with motion off, JavaScript
  off, or before any animation finishes. No content is hidden by default (the static frame carries every fact).
- Motion is decoration only. It never signals state, progress or errors.

## 4. Structure and rendering
- Reports today are **plain text** (`SavedReport.text`). A landing page needs sections, so the first step is an
  owner decision (see section 7): either (a) keep plain text and split on headings, or (b) store reports as a
  structured file (a list of sections with a kind and text) written by the report step.
- Rendering path (if OpenUI is approved, F-52): model output is parsed by the OpenUI parser into a component
  tree. Only components in a fixed library are allowed: `Section`, `Metric`, `Note`, `Chart` (later). Unknown
  or badly typed nodes are dropped and listed in a visible "could not show" note, never rendered raw.
- If OpenUI is not approved, the same page is built from the structured report file with plain Svelte
  components, with the same rules.
- Model output is untrusted data: it is never run, never used as HTML, and never sent back to a model from
  the page.

## 5. Accessibility
- One `h1` for the report title, `h2` per section, a landmark `main`, and a labelled region per section.
- Keyboard: the page works with the keyboard alone, in reading order, with a visible focus ring.
- Colour is never the only signal (metric trend uses text and a symbol).
- Check with a screen reader before release (open item from F-52).

## 6. Visual rules (from `frontend/DESIGN.md`)
- shadcn-svelte components only (`Card`, `Badge`, `Separator`, `Alert`). Add any new one with the CLI.
- Radii follow the scale in `DESIGN.md` (8px controls, 12px cards). Keep the 1px hairline borders.
- Colours and type from the tokens in `DESIGN.md`. Numbers in the monospace face (`font-mono`).
- Run `/unslop-ui` as the last pass. No decorative chrome, no filler copy, no hero banner with a slogan.
- Required skills before coding: `/frontend:frontend`, `shadcn`. Svelte code goes through `svelte-autofixer`
  until it returns no issues, when the Svelte MCP is connected (it is not connected right now; say so in the PR).

## 7. Owner decisions needed before building
1. **Report format**: plain text split on headings (a), or a structured report file (b). (b) is needed for
   reliable sections and charts.
2. **Motion style**: the fade and rise above, or no motion at all. Both satisfy the rules.
3. **Which reports get the page**: monthly only, or monthly, quarterly and yearly.
4. **Charts**: whether the first version includes charts, and which data they may show (aggregate only).
5. **Renderer**: OpenUI (after the keyboard and screen-reader pass and the telemetry opt-out) or plain Svelte.

## 8. Tests (synthetic fixtures only)
- Unit: section splitting; unknown component dropped; wrong prop type dropped; truncated input shows the note.
- Privacy: a coaching fixture string never appears in the rendered page; a report from a month with no
  consent is not shown as new.
- Motion: with reduced motion emulated, every section is visible with no transition class applied.
- Browser (after a passkey sign-in on the local stack): every section visible with JavaScript and motion
  off; keyboard tab order matches reading order; no console errors; no network request to a non-local host.

## 9. Out of scope for this draft
- Publishing, sharing links, PDF export, or any hosted artifact (not allowed for private data).
- Changes to how reports are written or what they analyse.
- Real reports. Only synthetic fixtures until the real-data gate is closed.
