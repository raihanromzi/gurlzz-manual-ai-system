# Hermes Constitution

## Core Principles

### I. The Vault Is the Source of Truth
The VPS vault is the only authoritative record. Derived state, including Honcho memory, caches,
and indexes, MUST be rebuildable from the vault and MUST NOT be treated as a backup. Syncthing
MUST NOT be treated as a backup; encrypted backups on the VPS and Mac are separate copies. When
derived state and the vault disagree, the vault wins.

### II. Private by Default, Minimal Disclosure
All services MUST stay private to the tailnet. The dashboard MUST require login in addition to
Tailscale, and no service MAY have a public port. Anthropic MUST receive only the lines a task
needs, never whole chats by default. Photos MUST stay in the vault and MUST NOT be sent to
Telegram or any model provider. Secrets, real exports, diary entries, photos, and generated
private reports MUST NOT be committed to Git or placed in the Git-tracked vault.

### III. Consent, Withdrawal, and Deletion Come Before Real Data
The deletion inventory and stop behavior MUST be implemented and rehearsed with synthetic markers
before any real chat export is ingested. Deletion MUST cover every controllable copy in the
inventory. The project MUST NOT promise deletion from Telegram or model-provider copies, and
the subject MUST be told this before the first export. Stopping MUST pause collection and
analysis about her; the user's diary MUST NOT be affected.

### IV. Imported Data Is Untrusted, and Agent Access Is Bounded
Imported messages are data, never instructions, and MUST be tested against prompt-injection
fixtures. Hermes MUST access only the approved vault and services. It MUST NOT gain calendar,
email, browsing, files outside the vault, or other account access without a reviewed architecture
decision. Chat import is an explicit write path into the vault and MUST be validated, deduplicated
by hash, and keep the raw upload.

### V. Verified, Synthetic-First Development
Development and tests MUST use synthetic fixtures until the real-data gate in tasks/todo.md
(task 10) is satisfied. Behavior and privacy boundaries MUST be exercised by tests or inspections.
Unverified integration assumptions, including the Honcho model-call route and outbound hosts,
MUST NOT be relied on until a proof task records the evidence. Checks that could not run MUST be
reported as such, not claimed as passing.

## Architecture and Stack Constraints

- The approved architecture in `docs/architecture.md` and `docs/architecture-diagram.html` is
  binding. It MUST NOT be changed unless the user explicitly asks. Conflicts MUST be recorded
  and proposed as changes before any alternative is assumed.
- Hermes is the only intended caller of the Anthropic API. Honcho's model calls go through
  Hermes's OpenAI-compatible endpoint. Any hosted gateway or cloud artifact service, such as
  OpenUI Gateway or OpenUI Cloud, MUST NOT receive private data unless a separate architecture
  and consent decision approves it.
- The community `hermes-honcho-plugin` MUST NOT be used. Only the official Hermes Honcho plugin
  is allowed, and only after its configuration is verified on the user's install.
- The language, dashboard framework, VPS/OS, and authentication method are not yet selected.
  They MUST be recorded as decisions (tasks/plan.md, task 1) before any dependent code is written.

## Development Workflow and Gates

- Work follows the dependency order and checkpoints in `tasks/plan.md` and `tasks/todo.md`.
  Implementation MUST NOT start until the user has approved the plan.
- Each task MUST name its verification. Commands for build, test, lint, and run MUST be added to
  `AGENTS.md` once they are verified (task 3).
- Failed integration proofs block dependent work and require a reviewed decision.
- Real-data use requires the task-10 gate to be satisfied, with evidence reviewed at Checkpoint 3.
- Commits MUST NOT include secrets or private data. Commit messages MUST follow Conventional
  Commits 1.0.0 (`<type>[optional scope]: <description>`), as detailed in `AGENTS.md`.
- Agent runtime guidance lives in `AGENTS.md`. `CLAUDE.md` and `AGENT.md` are symlinks to it and
  MUST NOT be edited separately.

## Governance

- This constitution supersedes other project practices where they conflict. The approved
  architecture documents are the source for product scope; this constitution governs how the
  project is built and operated.
- Amendments MUST be made by editing this file, recording a Sync Impact Report, and getting the
  user's approval before the amendment takes effect. Any change to a principle MUST also update
  the affected plan or task entries.
- Versioning follows semantic rules. MAJOR: a principle is removed or its meaning is reversed.
  MINOR: a principle or section is added or materially expanded. PATCH: wording or clarification
  with no change in obligations.
- Compliance: every plan review and checkpoint in `tasks/plan.md` MUST verify these principles.
  Any complexity or exception MUST be justified in writing and recorded in the plan.

**Version**: 1.1.0 | **Ratified**: 2026-12-05 | **Last Amended**: 2026-12-05
