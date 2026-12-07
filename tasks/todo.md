# Hermes implementation tasks

**Status (2026-12-07)**: Mac only. The system runs on this Mac, on localhost. The chat model goes through 9router on localhost to a provider account (decision 9). No VPS, Tailscale, Syncthing, Telegram, or Anthropic API (decisions 7, 8, 9).

Done: decisions recorded (Task 1), the native stack runs (Task 2 route, F-11), and the application skeleton passes `npm run verify` (Task 3). Memory: extraction works (F-14), and the job and food answers pass 12 of 12 with a forced search at the minimal, low, medium and high levels (F-18). An echo loop caused by stale Honcho process environment was found and stopped (F-20). Existing echo conclusions are still stored.

9router is now bound to 127.0.0.1:20128 (restarted 2026-12-06; the chat route was checked through Hermes). Max dialectic level passed 3 of 3 (F-22), with one allergy-wording caveat. Localhost listeners checked (F-22). Consent wording and provider retention need owner decisions. Backup (Task 6) was removed by the owner (decision 10) (see "Owner decisions" at the end). Task 4 is done. Passkey sign-in works on both passkeys. The owner waived the recovery test (2026-12-06), which is NOT passed: the store still holds both passkeys, so the recovery path is unverified. Task 6 was removed. Task 7 design and consent state module are done on synthetic data (`specs/001-implementation-decisions/consent-design.md`). Open: the consent draft (`consent-draft.md`, not agreed by her). The git-history risk is decided (decision 11: chats stay out of vault git, with a pre-commit guard, applied in `~/Documents/Hermes/hermes-vault`). Task 8: the stop and deletion module is done on synthetic data (F-27); the Honcho and Hermes adapters and the dashboard controls are open. The earlier status is in `specs/001-implementation-decisions/decisions.md` and `architecture-check.md`.

## Task 1: Record implementation decisions
- [x] Select language, dashboard framework, authentication approach, and fixture format; record reasons. *(Done 2026-12-06: TypeScript; SvelteKit + Svelte 5 + shadcn-svelte; login with a passkey; JSON fixtures. The VPS and OS choice is superseded: the system runs on the Mac only, decision 7.)*
- Verification: review decisions against `docs/architecture.md`, including the import-write exception.
- Depends on: none. Likely files: `specs/001-implementation-decisions/decisions.md`. Scope: S.

## Task 2: Prove the Honcho model route
- [x] (2026-12-07: done on synthetic data. The 10 allergy questions and the two "Mira" checks ran on a separate test workspace, 12 of 12 pass, then the workspace was deleted; F-80. Earlier: retrieval fixed, F-64.) With synthetic data and pinned versions, prove the route: Honcho deriver → Hermes → 9router (localhost) → provider. *(Route proven natively (F-11). Memory quality checked: F-12 failed, F-14 extraction works, F-15 to F-18 dialectic partial then passing at four levels, F-19 and F-20 echo loop. Max level passed 3 of 3 (F-22), with an allergy-wording caveat; more questions still needed.)*
- Verification: record requests, redacted configuration, versions, results and unsupported assumptions; never substitute a third-party plugin silently.
- Depends on: 1. Likely files: `backend/local/native/README.md`, `architecture-check.md`. Scope: M.

## Task 3: Establish a runnable development skeleton
- [x] Create the selected minimal application skeleton, synthetic fixtures, secret exclusions, and documented run, test, lint and build commands. *(Done 2026-12-06: SvelteKit + TypeScript; Vitest on synthetic fixtures; `.gitignore`/`.dockerignore` exclude secrets and private data; the Docker `verify` and `runtime` stages pass. Tailwind and shadcn-svelte are deferred to the first UI task.)*
- Verification: run each configured check and a minimal smoke test; document the exact commands in `AGENTS.md`.
- Depends on: 1. Likely files: application manifest, configuration, test fixture, `AGENTS.md`. Scope: M.

### Checkpoint 1
- [ ] Review tasks 1–3. The max level is tested (F-22); the allergy questions and the "Mira" check passed on synthetic data (F-80). Owner review.

## Task 4: Secure local access
- [x] (2026-12-07, F-86: a username and password login through Better Auth is added next to the passkey, so the owner can sign in and test. The owner creates the account with `scripts/create-dashboard-user.ts`.) Bind every service to localhost only (Hermes 8642, Honcho 8000, embedder 8080, 9router 20128, Postgres, Redis); require a passkey login on the dashboard (owner choice 2026-12-06: passkey on localhost, Tailscale dropped), with a tested recovery method (F-2); keep secrets out of the vault and Git.
- Progress (2026-12-06): listeners checked again and all service ports are on 127.0.0.1 (F-22); 9router bound to 127.0.0.1. Dashboard passkey login is built in `frontend/src/lib/server/auth/` with two passkeys (second = recovery), a setup token, sessions, and a guard in `frontend/src/hooks.server.ts`. Unit tests pass (`npm test`). Server checks pass: the page guard redirects, the API returns 401, and a wrong setup token is refused. Done 2026-12-06: two passkeys registered (the second on a phone through the QR flow), the setup token deleted, all listeners on 127.0.0.1. Sign-in with the Mac passkey failed with 403 (F-23, fixed in 4db5f1c); sign-in with the Mac passkey now succeeds, and sign-in with the phone passkey succeeds (owner test 2026-12-06). Sign-in with each passkey works. Recovery test waived by the owner on 2026-12-06; not passed (the store still has both passkeys). Re-test before relying on the second passkey (F-24). (remove the first passkey, then sign in with the second).
- Verification: check the listeners (`lsof -nP -iTCP -sTCP:LISTEN`), confirm no port is reachable from another host, and test authorized and unauthorized dashboard access.
- Depends on: 1, 3. Likely files: run scripts, dashboard auth config, security notes. Scope: M.

## Task 5: Set up vault layout and version recovery (Mac only)
- [x] Define the vault folder layout on the Mac, the only copy of the data. Versions are kept with git on the vault (owner choice 2026-12-06). Syncthing and the VPS replica are dropped. *(Done 2026-12-06: the vault is `/Users/raihanromzi/Documents/Hermes/hermes-vault` (moved from `~/hermes-vault` and opened in Obsidian as the main vault, with its git history), a local git repository with no remote; layout diary/, chats/raw/, chats/normalized/, photos/, reports/, personas/; photos are git-ignored. A synthetic create, edit, delete and recovery cycle passed. Hermes's API endpoint has no tools (`platform_toolsets: api_server: []`), and the vault is not mounted into Hermes.)*
- Verification: create a synthetic change, an edit and a delete; recover each one from the chosen version store; confirm Hermes can mount only the vault.
- Depends on: 4. Likely files: vault layout, operations notes. Scope: S.

## Task 6: Rehearse encrypted backup and restore (removed by owner, 2026-12-06)
- [-] Removed. The owner runs the system on this Mac only and keeps the data here, accepting the loss risk (decision 10). No separate backup is configured. FileVault is on (checked 2026-12-06).

### Checkpoint 2 (removed with Task 6)
- [-] Review local access and version recovery. Backup restore evidence is not required (decision 10).

## Task 7: Define consent and data provenance
- [x] Design and state module done on synthetic data (`specs/001-implementation-decisions/consent-design.md`, `frontend/src/lib/server/consent/`, 11 tests). Open: the consent wording (draft `consent-draft.md`, not agreed) and the git-history risk for deleted chats (owner decision, see the design note). Original task text:
- [x] Record consent and withdrawal state and attributable data categories without storing private content in logs; define the partial deletion scope and what is visible in reports. *(Done: consent state and withdrawal in `frontend/src/lib/server/consent/` (F-62, F-63); partial and full deletion scope in `deletion/config.ts` (F-48); reports show only the owner's diary mood numbers and analysis overviews, never coaching (F-43, F-82). Decision 2026-12-07: consent text is the agreed English text; an Indonesian text is only needed if she asks for it.)*
- Verification: review state transitions and synthetic records, including diary preservation and the provider-side copies made through 9router, which the system cannot delete.
- Depends on: 1. Likely files: consent design, data schema. Scope: S. (Task 6 removed, decision 10.)

## Task 8: Implement stop and deletion controls
- [x] Make withdrawal block further collection and analysis of her data while preserving the user's diary. Implement inventory-driven partial and full deletion across the local copies and derived state: vault, raw exports, Honcho conclusions and messages, Hermes memory and logs, version store and backups. *(Done 2026-12-07 on synthetic data. Dashboard stop and delete (F-28). Honcho workspace delete, off until `HONCHO_DELETE_ENABLED=1` (F-29). Vault trash removes only files whose bytes match a tombstone; vault git history must hold no chat paths (F-30). Live rehearsal on a throwaway Honcho workspace passed (F-30). Checked 2026-12-07: chat import and photo upload both call `assertCollectionAllowed`, and import refuses tombstoned uploads. Restore-time tombstone check is in place as `deletion/restore.ts` (F-78) and the runbook names it; there is no restore screen, so it is a manual step. The real-data Honcho run is the owner's to start.)*
- Verification: rehearse with synthetic markers in the vault, raw exports, Honcho (including the echo conclusions, F-19 and F-20), Hermes memory, logs, the version store and backups. Report copies that cannot be reached honestly, and prevent deleted data from returning on restore.
- Depends on: 2, 7. Likely files: deletion service, operations runbook, tests. Scope: M; split per storage subsystem if needed. Backups are not in the inventory (none exist, decision 10).

## Task 9: Import text chat exports
- [x] Add authenticated manual text-only upload with bounded validation, raw retention and deterministic deduplication before vault writes; handle repeated and partial imports safely.
- Verification: fixture tests for the supported format, duplicates, malformed or media input, interrupted writes and path traversal; inspect the raw and normalized vault output.
- Status (2026-12-07): done on synthetic data (F-31). Supports WhatsApp Android and iOS text exports; parser, import service, route `POST /api/chats/import` (session and active consent required, 5 MB cap), and a dashboard form. Raw kept at `chats/raw/<sha256>.txt`, messages at `chats/normalized/<sha256>.jsonl`, dedupe index outside the vault. Tests: 11 import and parser tests. Not yet checked: a real export from her phone (owner step). Uploads above 512 KB need `BODY_SIZE_LIMIT=5M` on the dashboard start command.
- Depends on: 3, 7, 8. Likely files: import service, dashboard form, tests. Scope: M.

## Task 10: Verify the real-data gate
- [x] Document provider retention and disclosure (the chat model reaches a provider through 9router), consent, FileVault, the deletion inventory, backup limits, and how unsupported deletion cases are resolved.
- Verification: repeat the synthetic stop and deletion tests and the import tests; confirm no real export is accepted until the prerequisites are met.
- Depends on: 2, 8, 9. Likely files: readiness checklist, operations notes. Scope: S. Backup limits are not applicable (decision 10).
- Status (2026-12-07): gate document written at `specs/001-implementation-decisions/real-data-gate.md` (F-34). FileVault verified on (`fdesetup status`). Synthetic checks for stop, deletion, Honcho gate and import pass. Still owner-only: consent wording (row 2), provider retention decision (row 3), Honcho real deletion and echo conclusions (rows 6 and 7), dashboard browser sign-in (row 9), upload body limits (row 10), photo deletion scope (row 11), backup check (row 13). Real data is not accepted until those are closed.

### Checkpoint 3
- [ ] Review the evidence and authorize real-data use only when the data gate is satisfied.

## Task 11: Save diary entries
- [x] Add authenticated diary template with feelings and mood, autosaved to the vault without changing consented chat data.
- Verification: test save, reload, failed-save feedback, concurrent editing and access control using fixtures.
- Status (2026-12-07): done on synthetic data (F-32). One markdown file per day in `vault/diary/YYYY-MM-DD.md`, mood 1 to 5, a fixed feelings list (`frontend/src/lib/diary-feelings.ts`), and notes up to 20,000 characters. Autosave after 0.8 s; a save names the version it replaces, so a stale tab gets a conflict. Tests: 14 (service and real route handlers, including the no-session refusal). Not yet checked in a browser: the signed-in autosave (needs a passkey sign-in).
- Depends on: 4, 5, 7. Likely files: diary UI, vault adapter, tests. Scope: M.

## Task 12: Build the private date album
- [x] Add manual photo upload and date and location album views backed by the vault. Photos never leave the Mac: no automatic upload and no image bytes in model requests.
- Verification: test upload validation and access control, and check that no image bytes enter a model request.
- Depends on: 4, 5, 7. Likely files: album UI, photo handler, tests. Scope: M.
- Status (2026-12-07): done on synthetic data (F-33). Sanitizer strips EXIF, XMP, comments and text chunks; store writes `vault/photos/<sha256>.<jpg|png>` plus a sidecar JSON (date, place up to 120, caption up to 300). Routes: `POST /api/photos` (multipart, session and active consent), `GET /api/photos` (index), `GET /api/photos/[id]` (session, `private, no-store`). Album card on the dashboard. Tests: 12 store and sanitizer, 5 real route handlers. Open for the owner: (a) photos are in the deletion inventory (checked 2026-12-07, `deletion/config.ts`), so a full delete removes them; (b) the dashboard start command needs `BODY_SIZE_LIMIT=11M`, or uploads above 512 KB are refused before the handler runs; the native scripts do not start the dashboard, so Task 20 must add it. Not yet checked in a browser (needs a passkey sign-in).

## Task 13: Configure bounded Hermes personas
- [~] Configure dr. Love and Mr. Analytics with explicit scopes, vault-only tools, selected-line model context and untrusted-chat isolation. *(F-85: the dr-love profile ran live on synthetic data through 9router with the persona plugin; the reply treated lines as data. Open: Honcho memory is off for the profiles until an owner decision names a user peer. Real chat lines remain behind the real-data gate.)*
- Honcho workspaces (F-75): `hermes-dr-love` and `hermes-mr-analytics` created, each profile resolves to its own workspace on the local Honcho. The main `hermes` workspace is unchanged.
- Live check (2026-12-07, F-69, F-76): synthetic injection fixtures (five lines, two questions through 9router) were not followed. The persona request trace was captured in F-74.
- Verification: use synthetic prompt-injection fixtures and request traces to verify allowed access, minimization and photo exclusion.
- Depends on: 2, 4, 7. Likely files: Hermes config, persona files, tests. Scope: M.
- Status (2026-12-07, F-70): wired in. A `pre_llm_call` plugin (`backend/local/personas/hermes_plugin/persona_context/`) adds the selected-line block for `dr-love` and `mr-analytics` only, and is enabled in both profiles. 5 synthetic plugin tests pass, and the hook runs through Hermes's plugin manager. Not done: a live request from a started profile. Real chat lines reach the model only after the real-data gate.
- Status (2026-12-07, F-76): the injection fixture set passed (see F-76).
- Status (2026-12-07, F-36): selected-line context builder and rule tests written: `backend/local/personas/context.py` and `test_context.py` (10 synthetic tests, `python3 -m unittest`). It covers selection caps, media and deleted records skipped, photo refusal, escaping of untrusted chat lines, and injection fixtures. Superseded: the plugin wires it into Hermes (F-70), and the request trace was captured (F-74). Earlier note:
- Status (2026-12-07, F-66, F-67): the live main Hermes identity is `~/hermes-native/data/SOUL.md` (approved text applied; the old file is backed up under `~/hermes-native/backups/`). Two profiles, `dr-love` and `mr-analytics`, exist under `~/.hermes/profiles/` on the 9router route, not started. Tool scope (2026-12-07): the CLI keeps only memory, session search, clarify and todo; terminal, file, web, browser, code execution, vision, media, skills, cron, delegation and computer use are disabled in both profiles (`hermes tools list` confirms). `key_env` is `NINEROUTER_API_KEY` (the key itself is not yet in the profile `.env`). Their profile SOUL texts were approved and applied on 2026-12-07 (F-71). The persona drafts (`personas/dr_love.md`, `personas/mr_analytics.md`) remain the full rules. Not done: approving the two profile SOUL texts, adding the profile `.env` keys (owner), and the synthetic prompt-injection and request-trace checks against the running Hermes.

## Task 14: Rebuild derived memory
- [x] Live run done on synthetic data (F-40): `HONCHO_REBUILD=1` test writes two synthetic chats and one tombstoned chat into a throwaway `rebuild-*` workspace. Result: one session and two messages written, the tombstoned chat never sent, a second run writes nothing again, and the real `hermes` workspace is unchanged. The throwaway workspace is deleted at the end.
- [x] Rebuild module written (F-39): `frontend/src/lib/server/memory/rebuild.ts`. It writes the vault's normalized chats into a throwaway workspace (name must match `rebuild-*`; the real `hermes` workspace is refused; localhost only). Tombstoned uploads are not read. Peer ids are hashes of sender names. Tests: 6 with a fake Honcho. Not done: a run against live Honcho (needs a throwaway rebuild and a model route check); the explicit reset uses the existing `deleteHonchoWorkspace`; the rebuild into her real workspace is the owner's decision.
- Status (2026-12-07, F-76): the live throwaway rebuild rehearsal passed (7 tests, workspace removed). Connection to Honcho is in place for the main stack and both profiles (F-75). The rebuild into her real workspace is still the owner's decision.
- Status (2026-12-07, F-37): not done. Honcho is running on localhost. A rebuild would write her chats into the real `hermes` workspace, which is an owner decision. The rebuild and deleted-marker checks need a throwaway workspace and a trace of which lines leave the Mac. Owner: say whether to rebuild, and against which workspace.
- [x] Connect the local Honcho to Hermes using the proved configuration, with the vault as the source and an explicit rebuild operation. *(Connection in place for the main stack and both profiles (F-75). The explicit rebuild module is `memory/rebuild.ts`, refused for the real `hermes` workspace. Decision 2026-12-07: no rebuild into her real workspace until she approves real data; the rebuild is available only to a throwaway `rebuild-*` workspace.)*
- Verification: rebuild synthetic memory from the vault, verify that only selected lines leave the Mac, and test that deleted markers do not return.
- Depends on: 2, 8, 13. Likely files: Honcho configuration, rebuild procedure, tests. Scope: M.

### Checkpoint 4
- [ ] Exercise diary, album, personas and memory rebuild using synthetic content.

## Task 15: Add evidence-based analysis
- [~] Part 1 done (F-39): diary metrics in `frontend/src/lib/server/analysis/diary-metrics.ts`: weekly and overall mood means with sample size, a confidence level, source dates, missing days counted apart from zero, withdrawn dates removed first, and feeling counts. Thresholds (3, 14, 28 scored days) are a proposal for owner review. 8 tests. Chat-based metrics (interest progress, personality map) were built in F-82; relationship mood and growth are not built.
- Status (2026-12-07, F-37): see part 1 above.
- [~] Define and generate interest progress, personality map, mood and growth metrics with uncertainty, dated evidence and appropriate persona scope. *(F-82: interest progress (no model) and personality map (9router) built and run on synthetic data. Relationship mood and growth metrics are not built; they need owner definitions.)*
- Verification: fixture tests for missing and contradictory evidence, score definitions, provenance and withdrawal behavior.
- Depends on: 9, 11, 13, 14. Likely files: analysis rules, vault output, tests. Scope: M; split individual metric implementations if needed.

## Task 16: Add daily critique
- Status (2026-12-07, F-42, F-82): `backend/local/personas/critique.py`: `critique_day` returns written, paused, no_data or failed; consent pause honoured. F-82: run live through 9router on synthetic data. Real model runs on her lines wait for the privacy and security review, which runs before any real chat is sent (owner's instruction).
- [x] Generate distinct critiques of her chats and the user's messages within consent and persona boundaries. *(F-82: live on synthetic data through 9router; her critique goes to the analysis folder, the owner's critique to owner_private. Real runs wait for the privacy and security review.)*
- Verification: inspect synthetic inputs and outputs, minimization, stop behavior and separation of coaching from shared reports.
- Depends on: 9, 13, 15. Likely files: critique workflow, prompts, tests. Scope: M.

## Task 17: Deliver local reminders
- Status (2026-12-07, F-44, F-54): dashboard reminders. Diary reminder shows on the dashboard after 21:00 when today's entry is empty (`frontend/src/lib/server/reminders/schedule.ts`, 8 tests; card on the page). Export reminder (F-55): shown when consent is active, the switch is on (default off), a 14-day slot has come, and no chat import has run since it. Settings card on the dashboard (anchor date and switch) saves to `reminder-settings.json` next to the consent file. Exact-boundary bug fixed in `reminders.py` (39 Python tests). Mechanism is dashboard-only (decided 2026-12-06). Not checked in a browser (needs passkey sign-in).
- Status (2026-12-07, F-54, F-55): done on synthetic data. Dashboard-only (owner decision). Diary and export reminders with the settings card. Consent wording and her agreement are still the owner's step.
- [x] Add reminders for the nightly diary and biweekly manual-export reminders, without Telegram. Decision 2026-12-07: dashboard only (the mechanism the owner chose on 2026-12-06); no macOS scheduler.
- Verification: test the schedule and timezone, retries, and that no photos or raw chats appear in any notification.
- Depends on: 4, 7, 13. Likely files: scheduler config, schedules, tests. Scope: M.

### Checkpoint 5
- [ ] Review synthetic analysis evidence, audience separation and reminder behavior.

## Task 17a: Prove OpenUI report compatibility
- Status (2026-12-07, F-46): partly done. Package identified and statically reviewed (`@openuidev/svelte-lang` 0.4.2, MIT, depends on `@openuidev/lang-core` 0.4.1). Found a PostHog install telemetry ping that is on by default. Parse-level prototype (F-50) and Svelte renderer prototype (F-52, `openui-prototype/svelte/`) done with synthetic data: browser network and console checked. Not done: keyboard and screen-reader pass, and the animated landing page. Depends on 13.
- [ ] Prototype an accessible report component library and rendering path with synthetic content. Record the framework, package versions, and how Hermes-generated content reaches the renderer.
- [~] Trace network calls, provider routing, data sent to model tools, artifact storage, retention and deletion. *(Static trace done, F-81: the only outbound host is PostHog telemetry, off unless the enable flag is set; no storage; no Hermes path built yet, so model routing and data-to-model stay open.)* Identify whether the path keeps to the approved vault and Hermes-only boundaries. Any hosted gateway or artifact service is not allowed for private data.
- Verification: render a synthetic report with charts and evidence, exercise invalid output and reduced motion, and document an architecture decision before real data use.
- Depends on: 1, 2, 3, 13. Likely files: synthetic prototype, integration notes. Scope: M.

## Task 18: Generate periodic reports
- Status (2026-12-07, F-43, F-82, F-83, F-84): `backend/local/personas/reports.py` (period bounds, mood summary from diary metrics, `write_report` writes once). Run live through 9router on synthetic data for monthly, quarterly and yearly. Still open: real-data runs (privacy review) and the OpenUI view (Task 17a).
- [x] Generate monthly, quarterly and yearly reports jointly using both personas, saved to the vault with evidence and appropriate audience boundaries. *(Decision 2026-12-07: 'jointly' means Mr. Analytics writes the overview and the owner's diary mood numbers are added without a model; dr. Love's coaching is never an input, per the architecture rule. Reports are write-once per period; a rebuild is done by deleting that period file and rerunning after the period closes.)* *(F-82: monthly report run live on synthetic data. F-83: quarterly and yearly reports also run live on synthetic data, from seven daily critiques. Reports are write-once, so a period must be built after it closes (owner decision on a rebuild command). The report uses Mr. Analytics only, so dr. Love's coaching stays out (architecture rule). Owner to decide whether 'jointly' means that.)*
- Verification: test period boundaries, missing data, scheduling idempotency, withdrawal and exclusion of private coaching.
- Depends on: 11, 13, 15, 17, 17a. Likely files: report generator, schedules, tests. Scope: M.

## Task 19: View reports and metrics
- Status (2026-12-07, F-45): done on synthetic data. `frontend/src/lib/server/reports/list.ts` (lists saved reports, newest first, plain text) and `frontend/src/lib/components/MetricsCard.svelte` / `ReportsCard.svelte`, wired into `+page.server.ts` and `+page.svelte`. Tests: 2 for the list. Not checked in a browser (needs a passkey sign-in). Animated landing page: draft spec for review in `specs/001-implementation-decisions/animated-landing-page.md` (F-53); not built.
- Status (2026-12-07, F-45, F-53): dashboard views done on synthetic data (metrics, saved reports, reminders, album). The animated landing page is a draft spec awaiting the owner's decisions. Browser checks need a passkey sign-in.
- [ ] Add authenticated dashboard views for metrics, OpenUI-rendered reports as animated landing pages, and the album. Respect reduced motion and audience rules.
- Verification: browser-check access, responsiveness, reduced motion, empty and error states, and report content with synthetic fixtures.
- Depends on: 12, 15, 17a, 18. Likely files: dashboard views, styles, browser tests. Scope: M; split by view if needed.

## Task 20: Rehearse launch and recovery
- Status (2026-12-07, F-76): the dashboard start is in `backend/local/native/dashboard.sh` and documented in the runbook, so the earlier note is out of date. Remaining: a full-stack restore rehearsal (after your review).
- Status (2026-12-07, F-46, F-47, F-51): history rewrite on full delete (diary, chats, reports, photos). Restore from git rehearsed in a temp vault. Static and loopback egress checks done (F-51). Not done: a full-stack restore on real data (would touch her data), and signed-in page egress.
- Status (2026-12-07, F-37): partly done. The runbook is at `docs/runbook.md`: start and stop from the real scripts, the listener check (Hermes services on 127.0.0.1 only), update, recovery, deletion and restore. Not verified: the dashboard start is not in a script yet, the restore on a second machine, a live egress check, and a deletion-and-restore rehearsal on the full stack. Depends on 14, 16, 17 and 19, which are not done.
- [ ] Document and exercise the Mac launch and stop scripts, update, failure recovery, deletion and restore procedures. Verify local access and the selected-line data flow end to end.
- Verification: run the configured tests and build, check listeners and egress, repeat synthetic deletion and restore, and log unresolved risks.
- Depends on: 10, 14, 16, 17, 19. Likely files: operations runbook, verification record. Scope: M.

### Final checkpoint
- [ ] Review all acceptance criteria, unresolved decisions and operational evidence before real use.

## Owner decisions needed
- Backup (Task 6): removed 2026-12-06. The owner keeps the data on this Mac and accepts the loss risk (decision 10).
- Reminder mechanism (Task 17): decided 2026-12-06 as dashboard only, and built (F-54, F-55).
- Delegated decisions (owner, 2026-12-07: 'pick the best decision that aligns with the docs'), recorded in F-84: (a) reports are read by her through the owner and carry no coaching; (b) the interest metric is visible only through the owner; (c) a metric is shown only with at least 3 scored days, with bands at 3, 14 and 28 (the diary thresholds, now adopted); (d) no owner note is shared into a report by default; (e) no rebuild command for reports (delete the period file to rebuild after close); (f) rebuild into her real Honcho workspace stays off until she approves real data; (g) body limits: dashboard start sets `BODY_SIZE_LIMIT=11M` (F-76); (h) photos stay in the full deletion inventory (F-33 and Task 8); (i) Indonesian consent text is not needed unless she asks.
- Fixed provider list (owner, 2026-12-07): the 65 models 9router lists are in `provider-retention-review.md`. Free-tier routes (`oc/*`) are excluded (owner, 2026-12-07); the owner removes them in 9router. Combo `se-mvp-saver` is allowed with all members (owner; Codex account confirmed as his). `mmf/mimo-auto` is excluded (owner). `ocg/` models are paid and allowed (owner). Security: rotate stored provider credentials after a check printed them (see provider review). Retention terms for each provider still to review.
- Model choice in 9router: the owner picks the provider and model there. It is not a development blocker (owner, 2026-12-07). The privacy and security review of the chosen route still runs before any real chat is sent.
- Consent wording: **approved by the owner and she said yes (2026-12-07), text unchanged.** Still open: the provider list for the rotating 9router pick (the text needs it), and the Indonesian version if needed (draft at `specs/001-implementation-decisions/consent-draft.id.md`, not agreed). Provider retention disclosure (Tasks 7 and 10). Reviewed 2026-12-07 (F-41): the route goes to a third-party relay with unknown terms. The owner chose option B (relay terms, `provider-retention-review.md` section 9); the owner's rule is that the model choice inside 9router is theirs, so the disclosure follows that choice.
- [x] Echo conclusions in Honcho deleted (F-73, owner choice 2026-12-07): all 9,997 conclusions in the `hermes` workspace. The 440 sessions and messages remain; deleting them is a separate owner decision.
- [x] Consent agreement recorded in the dashboard (2026-12-07, F-62, F-63). Consent file shows active for text `2026-12-07-en`.
- [x] Old Docker backend removed (2026-12-07, owner confirmed): `docker-compose.yml`, `fake-telegram`, `mock-llm`, the `embedder` and `hermes-honcho` Dockerfiles, `prove_route.py`. `embedder/server.py`, `hermes-honcho/fetch-plugin.sh` and the patch stay (the native stack uses them).
