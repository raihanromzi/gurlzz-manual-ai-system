# Tasks: Implementation Decisions Record

> **Superseded in part (2026-12-06, decisions 7, 8 and 9):** the VPS, Tailscale and Telegram parts of this record no longer apply. The system runs on the Mac only. Current status: `tasks/todo.md`.

**Input**: Design documents from `specs/001-implementation-decisions/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, quickstart.md

**Tests**: Not requested. This feature writes documents only, so no test tasks are generated. Verification is done by the checks in quickstart.md.

**Organization**: Tasks are grouped by user story (spec.md) so each story can be reviewed on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story the task belongs to (US1, US2)
- File paths are given in each description

**Field citations**: Constrained fields are cited as `data-model.md` `Entity.field`, for example
`data-model.md` `Decision.status`. The canonical rules live in data-model.md and are not copied here.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm the inputs exist before writing anything.

- [x] T001 Verify that `spec.md`, `plan.md`, `research.md`, `data-model.md`, and `quickstart.md` exist in `specs/001-implementation-decisions/`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared infrastructure that must exist before any user story.

No foundational tasks. This feature has no shared code, services, or configuration. Each user story
writes its own document.

**Checkpoint**: Foundation ready (nothing to block).

---

## Phase 3: User Story 1 - Record each implementation choice with its reason (Priority: P1) 🎯 MVP

**Goal**: One reviewable record listing the five choices (language, dashboard framework, VPS and OS,
authentication approach, fixture format), each with a status and either a reason or a dependency.

**Independent Test**: The owner reads `decisions.md` alone and can state, for each choice, its status
and reason or dependency (spec SC-001, SC-002).

### Implementation for User Story 1

- [x] T002 [US1] Create `specs/001-implementation-decisions/decisions.md` with five `Decision` entries, one per choice, with initial statuses from the "Current record" table in `data-model.md`
- [x] T003 [US1] Record "Dashboard framework" as `selected` in `specs/001-implementation-decisions/decisions.md`: choice SvelteKit + Svelte 5 + shadcn-svelte; reason from `research.md` Decision 1; architecture requirement from the research architecture-check table. Cite `data-model.md` `Decision.status`, `Decision.choice`, `Decision.reason`, and `Decision.architecture_requirement`
- [x] T004 [US1] Record "Programming language" as `unresolved` in `specs/001-implementation-decisions/decisions.md`: dependency "owner confirms language" (TypeScript proposed); resolving task 1 in `tasks/todo.md`. Cite `data-model.md` `Decision.status`, `Decision.dependency`, and `Decision.resolving_task`
- [x] T005 [US1] Record "VPS and OS" as `unresolved` in `specs/001-implementation-decisions/decisions.md`: dependency "owner selects VPS provider and OS"; resolving task 1 in `tasks/todo.md`. Cite `data-model.md` `Decision.status`, `Decision.dependency`, and `Decision.resolving_task`
- [x] T006 [US1] Record "Authentication approach" as `unresolved` in `specs/001-implementation-decisions/decisions.md`: dependency "owner selects method; architecture requires login plus Tailscale"; resolving task 1 in `tasks/todo.md`. Cite `data-model.md` `Decision.status`, `Decision.dependency`, and `Decision.resolving_task`
- [x] T007 [US1] Record "Fixture format" as `unresolved` in `specs/001-implementation-decisions/decisions.md`: dependency "owner selects format; must contain only synthetic data (constitution principle V)"; resolving task 1 in `tasks/todo.md`. Cite `data-model.md` `Decision.status`, `Decision.dependency`, and `Decision.resolving_task`
- [x] T008 [US1] Add a short "How to read this record" section at the top of `specs/001-implementation-decisions/decisions.md` that defines the four statuses from `data-model.md` `Decision.status`

**Checkpoint**: `decisions.md` lists all five choices with a valid status, reason or dependency each (spec SC-002). User Story 1 is complete.

---

## Phase 4: User Story 2 - Check every choice against the approved architecture (Priority: P2)

**Goal**: Each choice is checked against `docs/architecture.md`, including the chat-import write
exception. Conflicts are recorded as findings; the approved architecture is not changed.

**Independent Test**: The owner reads `architecture-check.md` and confirms every conflict is either
resolved in a decision or listed as an open finding with a proposed change (spec SC-003).

### Implementation for User Story 2

- [x] T009 [US2] Create `specs/001-implementation-decisions/architecture-check.md` with the architecture-check table from `research.md`, one row per choice (SvelteKit + adapter-node, shadcn-svelte, chat import as write path, remote functions)
- [x] T010 [US2] Add the chat-import write exception check to `specs/001-implementation-decisions/architecture-check.md`: state how validation and deduplication by hash keep the dashboard upload bounded, citing `docs/architecture.md` "Dashboard chat upload" and the import rules in `AGENTS.md`
- [x] T011 [US2] Record the private-bind check for the SvelteKit Node server as an architecture finding in `specs/001-implementation-decisions/architecture-check.md`: conflict "bind address not yet verified" against constitution principle II; proposed change "verify the bind address in task 4"; cite `data-model.md` `ArchitectureFinding.owner_status` and set it to `open`
- [x] T012 [US2] Record the experimental remote-functions decision (not selected) in `specs/001-implementation-decisions/architecture-check.md` with its reason from `research.md`
- [x] T013 [US2] Confirm in `specs/001-implementation-decisions/architecture-check.md` that no conflict is left unrecorded: every row in the check table is either "Pass", or has a finding with `ArchitectureFinding.owner_status` set

**Checkpoint**: `architecture-check.md` records all checks and findings; `docs/` is unchanged. User Story 2 is complete.

---

## Phase N: Polish & Cross-Cutting Concerns

**Purpose**: Checks that cover both stories.

- [x] T014 Run the privacy scan in `specs/001-implementation-decisions/quickstart.md` (step 4) over `specs/001-implementation-decisions/`; fix any private content found (spec FR-006, SC-004)
- [x] T015 Run the approved-architecture check in `specs/001-implementation-decisions/quickstart.md` (step 5) and confirm `docs/` has no changes
- [x] T016 [P] Link `specs/001-implementation-decisions/decisions.md` from `tasks/plan.md` in the "Open decisions" section, without changing the open questions themselves
- [x] T017 Run the steps in `specs/001-implementation-decisions/quickstart.md` (steps 1–3) and confirm each one passes

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies. Start here.
- **Foundational (Phase 2)**: Empty. Nothing blocks the user stories.
- **User Story 1 (Phase 3)**: Depends on T001. This is the MVP.
- **User Story 2 (Phase 4)**: Depends on the decision entries from User Story 1 (T002–T008), since the architecture check refers to them.
- **Polish (Phase N)**: Depends on both stories.

### User Story Dependencies

- **US1 (P1)**: Independent. Can be completed and reviewed alone.
- **US2 (P2)**: Uses US1's decisions. Its check table can be drafted in parallel, but finalizing it needs T002–T008.

### Within Each User Story

- US1: T002 creates the file; T003–T008 add entries to it, in order.
- US2: T009 creates the file; T010–T013 add to it, in order.

### Parallel Opportunities

- T016 touches a different file (`tasks/plan.md`) and can run at any time after T002.
- T009 can start while T003–T008 are being written, since it targets a different file.

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: T001.
2. Complete Phase 3: T002–T008.
3. **STOP and VALIDATE**: the owner reads `decisions.md` and checks SC-001 and SC-002.

### Incremental Delivery

1. T001 → US1 (T002–T008) → review the record (MVP).
2. US2 (T009–T013) → review the architecture check.
3. Polish (T014–T017) → the feature is complete.

---

## Notes

- Tests are not generated. Verification is the quickstart.md checks, which are in the Polish phase.
- Language, VPS and OS, authentication, and fixture format stay `unresolved` until the owner decides them. No task in this file chooses them.
- Stop at the US1 checkpoint if the owner wants to review the record before the architecture check.
