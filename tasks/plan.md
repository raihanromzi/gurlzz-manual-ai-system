# Implementation plan: Hermes personal assistant

> **Superseded (2026-12-06, decisions 7, 8 and 9):** this document describes the earlier VPS, Tailscale, Syncthing, Telegram and Anthropic design. The current design is Mac only, with the chat model reached through 9router. Read the VPS and Anthropic wording as superseded. The current task list is `tasks/todo.md`. Kept for reference until the owner approves a rewrite.


Sources: `docs/architecture.md` and `docs/architecture-diagram.html` (approved). Tasks: `tasks/todo.md`. This is a plan, not an implementation or a claim that integrations have been verified.

## Goal and sequencing
Build a private, single-user assistant around a VPS vault, with manual chat imports, diary and photo management, two personas, derived memory, reminders and reports. Use synthetic data until security, consent, deletion, and recovery gates are demonstrated. Start with integration proofs because Honcho's model route and network behavior are unresolved; then deliver narrow working slices through the dashboard and vault. The details of framework, languages, VPS, deployment mechanism, authentication and parsing formats are not selected by the architecture.

Dependencies: decisions and proof of integration (1–3) → private foundation and recovery (4–6) → consent, deletion and import (7–10) → diary, photos and agent (11–14) → analysis, reminders and reports (15–19) → end-to-end release verification (20). Tasks 11–12 can proceed independently after their prerequisites; avoid concurrent edits to shared contracts and migrations.

## Decisions and limits
- Vault is authoritative; derived Honcho memory must be rebuildable, not treated as backup.
- Hermes is the sole intended Anthropic caller; validate the Honcho deriver and outbound network path before adopting the design. A failed proof blocks dependent integration and requires a reviewed architecture decision.
- Scope all tools and mounts to the vault. Login plus Tailscale protects dashboard; do not expose services publicly. Photos never enter model or Telegram requests.
- Text imports are manual; preserve raw uploads and deduplicate normalized messages. Define normalization, identity and partial import recovery with examples before implementation.
- Do not use actual private data until deletion, stop/withdrawal, backup recovery and provider-retention disclosures have been reviewed and tested. The architecture specifies no automatic purge.
- Analysis and interest scores are uncertain interpretations, not facts; show their basis and avoid unsupported diagnostic claims.

## OpenUI report approach
Use the OpenUI skill to explore a polished, animated report experience for the monthly, quarterly and yearly reports. Prototype with synthetic content first: define a small, accessible component library for report sections, evidence and charts; preserve report content in the vault and render only through the authenticated dashboard. Select renderer packages only after the application framework is chosen. Validate generated layouts, handle invalid output gracefully, support reduced motion and ensure private coaching is excluded from shared reports.

OpenUI Gateway is a hosted inference option, not an approved data route in the current architecture. Its features include streaming correction, provider fallbacks, free development models, provider choice and BYOK; see [Gateway pricing and terms](https://www.openui.com/docs/gateway/pricing-credits). Its dashboard-generation workflow may send tool results to the model provider and store artifacts in OpenUI Cloud. Verify actual data flows, artifact storage, retention, fallbacks and deletion capabilities with synthetic data. Do not send real private information to a gateway, enable alternate providers, or treat cloud artifacts as the source of truth without a separately reviewed architecture and consent decision. Free-model data may be used for training according to the cited pricing page. If the approved Hermes-only route cannot support the desired OpenUI workflow, document the incompatibility for review before proceeding.

## Risks and gates
| Risk | Mitigation and gate |
| --- | --- |
| Honcho cannot use Hermes endpoint or contacts unknown hosts | Synthetic integration and egress tests in task 2; record exact versions and evidence. Stop before real data if unsupported. |
| Deletion misses synced copies, versions, logs, snapshots, or backups | Build and rehearse inventory-driven deletion and restoration with synthetic markers; explicitly document unreachable provider/Telegram copies. |
| Sync is mistaken for backup or propagates deletion | Configure versioning on both peers, separate encrypted backups and test restoration before ingestion. |
| Imported chat injects instructions or leaks other data | Strict vault/tool boundaries, untrusted-input tests, selected-line provider payload checks and egress controls. |
| Deleting chat-derived content harms the user's diary | Establish provenance, scope and reversible isolation; test partial and full requests. |
| Scores overstate inference or leak private coaching | Label uncertainty, provenance and audience separation; test report content with fixtures. |

## Open decisions before affected work
Status of the task 1 decisions (selected and unresolved, with dependencies) is recorded in `specs/001-implementation-decisions/decisions.md`.
1. Which language, dashboard framework, authentication method and VPS/OS? Settled in task 1: TypeScript; SvelteKit + Svelte 5 + shadcn-svelte; passkey login (needs HTTPS and recovery, see architecture-check F-2); Ubuntu 24.04 LTS. Still open: the VPS provider, needed before task 2.
2. Which WhatsApp export variants, locale/timezone, identity matching and exact duplicate rules? Decide before task 9, including collisions and re-exports.
3. What are the exact metric definitions, scale, evidence, report layout and reminder times? Define before tasks 15–19; never infer ground truth from a score.
4. What are backup locations, encryption/key custody, snapshot access and deletion procedure for immutable copies? Decide before task 6; reconcile deletion promises with technical limits.
5. How are consent, partial deletion scope, her review access and withdrawal recorded without retaining the deleted material? Decide before task 7.
6. Verify current Anthropic and Telegram retention terms and disclose limits before the first export. Provider copies and Telegram history are outside the deletion list.
7. Clarify conflict in the architecture: dashboard is described as read-only except diary/photos but also must upload chats; treat chat import as an explicit additional write path pending confirmation.

8. Decide whether any OpenUI hosted gateway or cloud artifact service is acceptable after reviewing its data flows, retention, provider fallback and deletion implications; otherwise prove a route consistent with the existing architecture.

## Checkpoints
- After 1–3: review documented integration and threat-model evidence; decide whether to proceed without changing the approved architecture.
- After 4–6: private access and synthetic backup/restore demonstrated.
- After 7–10: stop, deletion and repeat-import flows demonstrated with synthetic markers before any real export.
- After 11–14: diary, album and bounded agent tested with synthetic content.
- After 15–17: evidence-backed analysis and reminders tested without unnecessary data disclosure.
- After 18–20: report access, full recovery/deletion rehearsal and launch review complete.

## Skill selection
Project-local copies of existing skills are in `.gemini/skills/`, shared with Claude via symlink: planning-and-task-breakdown, security-and-hardening, test-driven-development, incremental-implementation, debugging-and-error-recovery, frontend-ui-engineering, source-driven-development and openui. They cover planning, privacy/security, behavioral verification, small slices, failures, dashboard work and checking upstream documentation. Review their own references and applicability at use time. No framework-specific skill is assumed before the stack decision. Additional candidates: Anthropic's [frontend-design](https://skills.sh/anthropics/skills/frontend-design) for visual work and Vercel's [React best practices](https://skills.sh/vercel-labs/agent-skills/vercel-react-best-practices) only if React is selected. These are recommendations, not installed dependencies.
