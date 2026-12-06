# Implementation Plan: Implementation Decisions Record

> **Superseded (2026-12-06, decisions 7, 8 and 9):** this document describes the earlier VPS, Tailscale, Syncthing, Telegram and Anthropic design. The current design is Mac only, with the chat model reached through 9router. Read the VPS and Anthropic wording as superseded. Kept for reference until the owner approves a rewrite.


**Branch**: `001-implementation-decisions` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-implementation-decisions/spec.md`

## Summary

Record the five implementation choices for Hermes (language, dashboard framework, VPS and OS,
authentication approach, fixture format). Each entry gets a status, a reason, and either the
architecture requirement it satisfies or the dependency that blocks it, then is checked against
`docs/architecture.md`.

The owner has chosen the dashboard framework: SvelteKit with Svelte 5 and shadcn-svelte, chosen for
speed. This plan records that choice, checks it against the architecture, and leaves the other four
choices unresolved, each with its dependency. This feature writes documents only. It creates no
application code.

## Technical Context

**Language/Version**: Unresolved. Owner to confirm. TypeScript is proposed (see research.md).
**Primary Dependencies**: Dashboard: SvelteKit, Svelte 5, shadcn-svelte, Tailwind CSS (recorded
as selected). No other dependency is selected by this feature.
**Storage**: Markdown files in `specs/001-implementation-decisions/` and `AGENTS.md`. No database.
**Testing**: Document review against the spec's checklist (`checklists/requirements.md`) and the
privacy scan in spec SC-004. No automated test runner exists yet (task 3 adds one).
**Target Platform**: Repository documents read by the owner. The dashboard target (Node server on
the VPS behind Tailscale) is recorded for the architecture check, not built here.
**Project Type**: Documentation (decision record). No application code in this feature.
**Performance Goals**: Not applicable to this feature. The owner's "fast app" goal applies to the
dashboard and is tested in a later task.
**Constraints**: No private data in the record (FR-006). Approved architecture documents unchanged
(FR-007). Synthetic examples only.
**Scale/Scope**: Five decisions, plus any architecture findings.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Checked against `.specify/memory/constitution.md` v1.0.0:

| Principle | Check | Result |
| --- | --- | --- |
| I. Vault is source of truth | The record and plan do not store data outside the repo. The dashboard stores state in the vault (checked in task 11+). | Pass |
| II. Private by default | SvelteKit on a Node server must bind to a private address behind Tailscale and login. No public port. | Pass, conditional: verify the bind address in task 4 |
| III. Consent and deletion first | This feature stores no personal data. | Pass (not applicable) |
| IV. Untrusted input, bounded access | No new agent access. Chat import stays the dashboard write path (validation in task 9). | Pass |
| V. Synthetic-first verification | Fixture format is unresolved and must be synthetic. No real data is used. | Pass |

Architecture and stack constraints:
- Hermes remains the only Anthropic caller. The frontend makes no model calls.
- The community Honcho plugin is not used.
- The hosted gateway and artifact services remain unapproved.

**Gate result**: PASS. No violations, so Complexity Tracking is not needed.

## Project Structure

### Documentation (this feature)

```text
specs/001-implementation-decisions/
├── spec.md                 # Feature specification
├── plan.md                 # This file
├── research.md             # Phase 0: decisions and the Svelte docs check
├── data-model.md           # Phase 1: decision and finding entities
├── quickstart.md           # Phase 1: how to review the record
├── checklists/
│   └── requirements.md     # Spec quality checklist
└── tasks.md                # Created by /speckit-tasks, not by this plan
```

`contracts/` is not created. This feature exposes no interface to users or other systems. The
dashboard routes are defined by later tasks (task 11 onward).

### Source Code (repository root)

No source code is written by this feature. The decision record itself lives in
`specs/001-implementation-decisions/` and is linked from `tasks/plan.md`.

**Structure Decision**: Documentation-only feature. The frontend layout (SvelteKit routes, components
in `frontend/src/lib/components/ui`) is decided in task 3 when the skeleton is created, not here.

## Complexity Tracking

No constitution violations. Nothing to justify.

## Phase 0 and Phase 1 outputs

- `research.md`: dashboard framework decision with sources, the four unresolved choices, and the
  architecture check. The Svelte MCP was not connected, so the docs were read directly.
- `data-model.md`: decision and architecture-finding entities, plus the initial record.
- `quickstart.md`: how the owner reviews and completes the record.
