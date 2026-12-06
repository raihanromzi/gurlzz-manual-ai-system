# Hermes implementation tasks

**Status (2026-12-06, Mac only)**: the owner chose a Mac-only system: local Ollama model (`qwen2.5:7b-instruct`, 64K variant), no VPS, no Tailscale, no Telegram, no Anthropic (decisions 7 and 8). The task list below still describes the VPS and Telegram; it needs a rewrite after review. Stack config is updated; the 64K model test is blocked until Docker has about 12 GB. Task 1 in progress (all choices settled except the VPS provider; see `specs/001-implementation-decisions/decisions.md`). Task 3 done: skeleton, fixtures, and commands verified (see `AGENTS.md`). Decision (2026-12-06): the dashboard stays private on the tailnet. Public hosting on Vercel is declined, so no public port or Vercel deploy is planned. Task 2 partly done locally: Honcho's deriver calls Hermes (custom provider) and Hermes calls the mock, with chat requests traced to the Hermes container. Embeddings go to the local embedder, not the mock (F-4). A schema migration to 384 dimensions was tested on the local stack only (F-4). The local embedding model all-MiniLM-L6-v2 (Apache-2.0, 384 outputs) is downloaded to a git-ignored folder; a local embedder service (numpy, OpenAI-compatible `/v1/embeddings`) now serves it to Honcho, and the route proof passes with 384-dimensional vectors. Honcho plugin on the Hermes side (pinned 894b8832, honcho-ai 2.11.0) is installed and enabled, and messages are stored in Honcho; its outbound route is blocked (F-6). Tool-call isolation (F-5) is tested locally: Hermes rejects a forced tool call and runs nothing. Telegram is tested locally with a fake Bot API (allowed sender answered, unauthorized sender blocked, nothing sent to the stranger). Not tested: the real Telegram service. F-8 (large Honcho sync batches) is fixed and built into the local Hermes image; dialectic timeouts under load (F-9) are fixed locally by raising Hermes' concurrent-run cap to 50 (the cap of 10 caused 429s and 30 s timeouts); Hermes still runs calls one at a time, so re-check under real load on the VPS.

## Task 1: Record implementation decisions
- [ ] Select language, dashboard framework, VPS/OS, authentication approach, and fixture format; record reasons and unresolved dependencies. *(Status: four of five settled; VPS provider open.)*
- Verification: review decisions against `docs/architecture.md`, including the import-write exception.
- Depends on: none. Likely files: `tasks/plan.md`, decision record. Scope: S.

## Task 2: Prove the Honcho model route
- [ ] With synthetic data and pinned versions, prove or disprove self-hosted Honcho deriver → Hermes OpenAI-compatible endpoint → Anthropic, including config paths, auth, memory-file behavior and observable outbound hosts.
- Verification: record requests, redacted configuration, versions, results and unsupported assumptions; never substitute a third-party plugin silently.
- Depends on: 1. Likely files: integration notes, disposable test config. Scope: M.

## Task 3: Establish a runnable development skeleton
- [x] Create the selected minimal application skeleton, synthetic fixtures, secret exclusions, and documented run, test, lint and build commands. *(Done 2026-12-06: SvelteKit + TypeScript; Vitest on synthetic fixtures; `.gitignore`/`.dockerignore` exclude secrets and private data; Docker `verify` and `runtime` stages pass. Tailwind and shadcn-svelte are deferred to the first UI task.)*
- Verification: run each configured check and a minimal smoke test; document the exact commands in `AGENTS.md`.
- Depends on: 1. Likely files: application manifest, configuration, test fixture, `AGENTS.md`. Scope: M.

### Checkpoint 1
- [ ] Review tasks 1–3 and decide how to resolve any failed integration proof before proceeding.

## Task 4: Secure private access
- [ ] Provision a reproducible private service baseline: key-only SSH, private bindings, Tailscale access and authenticated dashboard; keep secrets out of the vault and Git.
- Verification: test authorized and unauthorized dashboard access and inspect external service exposure.
- Depends on: 1, 3. Likely files: deployment config, access config, security notes. Scope: M.

## Task 5: Establish vault synchronization
- [ ] Create a synthetic VPS vault and Mac replica; configure Syncthing with versioning on both sides and discovery, relaying and NAT traversal disabled.
- Verification: test two-way changes, conflict handling and version recovery; confirm no unintended access or mounts.
- Depends on: 4. Likely files: vault layout, sync configuration, operations notes. Scope: M.

## Task 6: Rehearse encrypted backup and restore
- [ ] Document and configure separate encrypted backups on VPS and Mac with key custody and snapshot inventory; confirm FileVault before real data.
- Verification: restore synthetic files independently of Syncthing and record deletion limitations for backups/snapshots.
- Depends on: 5. Likely files: backup configuration, restore runbook. Scope: M.

### Checkpoint 2
- [ ] Review private access, sync/version recovery and separate backup restore evidence.

## Task 7: Define consent and data provenance
- [ ] Record consent/withdrawal state and attributable data categories without storing private content in logs; define partial deletion scope and report visibility.
- Verification: review state transitions and synthetic records, including diary preservation and provider/Telegram limitations.
- Depends on: 1, 6. Likely files: consent design, data schema. Scope: S.

## Task 8: Implement stop and deletion controls
- [ ] Make withdrawal block further collection and analysis of her data while preserving the user's diary; implement inventory-driven partial/full deletion across controllable copies and derived state.
- Verification: rehearse with synthetic markers in both vaults, raw exports, Honcho, Hermes memory and logs, Syncthing versions/trash, backups and snapshots; report inaccessible copies honestly and prevent deleted data from reappearing on restore.
- Depends on: 2, 6, 7. Likely files: deletion service, operations runbook, tests. Scope: M; split per storage subsystem if needed.

## Task 9: Import text chat exports
- [ ] Add authenticated manual text-only upload with bounded validation, raw retention and deterministic deduplication before vault writes; handle repeated/partial imports safely.
- Verification: fixture tests for supported format, duplicates, malformed or media input, interrupted writes and path traversal; inspect raw and normalized vault output.
- Depends on: 3, 7, 8. Likely files: import service, dashboard form, tests. Scope: M.

## Task 10: Verify the real-data gate
- [ ] Document provider/Telegram retention and disclosure, consent, FileVault, deletion inventory, backup limitations, and the resolution of unsupported deletion cases.
- Verification: repeat synthetic stop/deletion and import tests; confirm no real export is accepted until prerequisites are satisfied.
- Depends on: 2, 6, 8, 9. Likely files: readiness checklist, operations notes. Scope: S.

### Checkpoint 3
- [ ] Review the evidence and authorize real-data use only when the data gate is satisfied.

## Task 11: Save diary entries
- [ ] Add authenticated diary template with feelings and mood, autosaved to the vault without changing consented chat data.
- Verification: test save, reload, failed-save feedback, concurrent editing and access control using fixtures.
- Depends on: 4, 5, 7. Likely files: diary UI, vault adapter, tests. Scope: M.

## Task 12: Build the private date album
- [ ] Add manual photo upload and date/location album views backed by the vault; prohibit automatic or Telegram uploads.
- Verification: test upload validation, access control and that no image bytes enter model or Telegram payloads.
- Depends on: 4, 5, 7. Likely files: album UI, photo handler, tests. Scope: M.

## Task 13: Configure bounded Hermes personas
- [ ] Configure dr. Love and Mr. Analytics with explicit scopes, vault-only tools, selected-line model context and untrusted-chat isolation.
- Verification: use synthetic prompt-injection fixtures and network/tool traces to verify allowed access, minimization and photo exclusion.
- Depends on: 2, 4, 7. Likely files: Hermes config, persona files, tests. Scope: M.

## Task 14: Rebuild derived memory
- [ ] Connect self-hosted Honcho to Hermes using the proved configuration, with the vault as source and an explicit rebuild operation.
- Verification: rebuild synthetic memory from the vault, verify selected-line provider traffic, and test that deleted markers do not return.
- Depends on: 2, 8, 13. Likely files: Honcho configuration, rebuild procedure, tests. Scope: M.

### Checkpoint 4
- [ ] Exercise diary, album, personas and memory rebuild using synthetic content.

## Task 15: Add evidence-based analysis
- [ ] Define and generate interest progress, personality map, mood and growth metrics with uncertainty, dated evidence and appropriate persona scope.
- Verification: fixture tests for missing/contradictory evidence, score definitions, provenance and withdrawal behavior.
- Depends on: 9, 11, 13, 14. Likely files: analysis rules, vault output, tests. Scope: M; split individual metric implementations if needed.

## Task 16: Add daily critique
- [ ] Generate distinct critiques of her chats and the user's messages within consent and persona boundaries.
- Verification: inspect synthetic inputs/outputs, minimization, stop behavior and separation of coaching from shared reports.
- Depends on: 9, 13, 15. Likely files: critique workflow, prompts, tests. Scope: M.

## Task 17: Deliver private reminders
- [ ] Configure private Telegram bot and scheduler for nightly diary and biweekly manual-export reminders; restrict commands to the authorized user.
- Verification: test schedule/timezone, unauthorized sender rejection, retries and absence of photos/raw chats in messages.
- Depends on: 4, 7, 13. Likely files: bot configuration, schedules, tests. Scope: M.

### Checkpoint 5
- [ ] Review synthetic analysis evidence, audience separation and reminder behavior.

## Task 17a: Prove OpenUI report compatibility
- [ ] Prototype an accessible report component library and rendering path with synthetic content; record required framework, package versions and how Hermes-generated content reaches the renderer.
- [ ] Trace network calls, provider routing, data sent to model tools, artifact storage, retention and deletion; identify whether the path meets the approved vault and Hermes-only boundaries.
- Verification: render a synthetic report with charts and evidence, exercise invalid output and reduced motion, and document an architecture decision for any hosted gateway or artifact service before real data use.
- Depends on: 1, 2, 3, 13. Likely files: synthetic prototype, integration notes. Scope: M.

## Task 18: Generate periodic reports
- [ ] Generate monthly, quarterly and yearly reports jointly using both personas, saved to the vault with evidence and appropriate audience boundaries.
- Verification: test period boundaries, missing data, scheduling idempotency, withdrawal and exclusion of private coaching.
- Depends on: 11, 13, 15, 17, 17a. Likely files: report generator, schedules, tests. Scope: M.

## Task 19: View reports and metrics
- [ ] Add authenticated dashboard views for metrics, OpenUI-rendered reports as animated landing pages, and the album; respect reduced motion and audience rules.
- Verification: browser-check access, responsiveness, reduced motion, empty/error states and report content with synthetic fixtures.
- Depends on: 12, 15, 17a, 18. Likely files: dashboard views, styles, browser tests. Scope: M; split by view if needed.

## Task 20: Rehearse launch and recovery
- [ ] Document and exercise deployment, update, failure recovery, deletion and restore procedures; verify private access and selected-line data flow end to end.
- Verification: run configured tests/build, inspect egress and public exposure, repeat synthetic deletion/restore and conduct a full workflow review; log unresolved risks.
- Depends on: 10, 14, 16, 17, 19. Likely files: operations runbook, verification record. Scope: M.

### Final checkpoint
- [ ] Review all acceptance criteria, unresolved decisions and operational evidence before real use or launch.
