# Feature Specification: Implementation Decisions Record

> **Superseded (2026-12-06, decisions 7, 8 and 9):** this document describes the earlier VPS, Tailscale, Syncthing, Telegram and Anthropic design. The current design is Mac only, with the chat model reached through 9router. Read the VPS and Anthropic wording as superseded. Kept for reference until the owner approves a rewrite.


**Feature Branch**: none (no branch hook; repository is on `main`)

**Created**: 2026-12-05

**Status**: Complete (2026-12-05). Tasks T001–T017 done. Language, OS, authentication, and fixture format settled; VPS provider open.

**Input**: User description: "Record implementation decisions (tasks/todo.md, Task 1): select language, dashboard framework, VPS/OS, authentication approach, and fixture format; record reasons and unresolved dependencies; review decisions against docs/architecture.md, including the import-write exception."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Record each implementation choice with its reason (Priority: P1)

As the owner of the Hermes system, I want each implementation choice recorded with its status, the reason for it, and any dependency that blocks it, so that later work can rely on the choice without deciding it again.

The five choices are: the programming language, the dashboard framework, the VPS and operating system, the authentication approach, and the fixture format used for testing.

**Why this priority**: Every later task depends on these choices. Without them, no code, test, or deployment work can start safely.

**Independent Test**: The owner reads the decision record alone and can state, for each of the five choices, whether it is selected or unresolved, and why.

**Acceptance Scenarios**:

1. **Given** the five choices have not been recorded, **When** the owner completes this feature, **Then** the record lists each choice with a status of either selected or unresolved.
2. **Given** a choice is marked selected, **When** the owner reads its entry, **Then** the entry states the reason for the choice and the architecture requirement it satisfies.
3. **Given** a choice cannot be made yet, **When** the owner reads its entry, **Then** the entry names the unresolved dependency and the task that will resolve it.

---

### User Story 2 - Check every choice against the approved architecture (Priority: P2)

As the owner, I want each choice checked against the approved architecture, including the rule that chat import is an explicit write path into the vault, so that no choice quietly breaks a privacy or consent boundary.

**Why this priority**: The architecture is the agreed baseline. A choice that conflicts with it would undo decisions the owner already made about privacy and consent.

**Independent Test**: The owner reviews the findings list and confirms every conflict is either resolved in a recorded decision or shown as an open finding with a proposed change.

**Acceptance Scenarios**:

1. **Given** a choice would send private data to a service the architecture does not approve, **When** the check runs, **Then** the choice is marked blocked and a finding records the conflict and a proposed change.
2. **Given** the import-write exception is relevant to a choice, **When** the check runs, **Then** the record states how that choice keeps the exception bounded and validated.
3. **Given** a conflict is found, **When** the feature completes, **Then** the approved architecture documents remain unchanged.

---

### Edge Cases

- A choice depends on an integration that has not been proven, such as the Honcho model-call route. The choice must stay unresolved until the proof task records evidence.
- A candidate option is a hosted service that may receive private data. It must be recorded as not approved unless a separate architecture and consent decision approves it.
- The owner later changes a choice. The earlier entry must remain, marked superseded, with its original reason kept.
- The fixture format is chosen with real exports, diary entries, or photos in the examples. The examples must be synthetic.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The decision record MUST cover five choices: programming language, dashboard framework, VPS and operating system, authentication approach, and fixture format.
- **FR-002**: Each selected choice MUST state the reason for it and the architecture requirement it satisfies.
- **FR-003**: Each choice that cannot yet be made MUST name its unresolved dependency and the task that resolves it.
- **FR-004**: Every choice MUST be checked against `docs/architecture.md`, including the chat-import write exception. Each conflict MUST be recorded as a finding with a proposed change.
- **FR-005**: No choice MAY route private data to a service the approved architecture does not allow: the vault, the tailnet, the Hermes-only Anthropic route, and the approved Honcho setup.
- **FR-006**: The record MUST NOT contain real chat exports, diary entries, photos, secrets, or other private content, including in examples.
- **FR-007**: This feature MUST NOT modify the approved architecture documents in `docs/`.
- **FR-008**: A changed choice MUST be recorded as a new entry that supersedes the earlier one, and the earlier reason MUST be kept.

### Key Entities *(include if feature involves data)*

- **Decision**: One implementation choice. Attributes: name, status (selected, unresolved, blocked, or superseded), reason, architecture requirement satisfied, and unresolved dependency with the task that resolves it.
- **Architecture finding**: A conflict between a choice and the approved architecture. Attributes: the choice affected, the architecture section, the conflict, the proposed change, and whether the owner has accepted it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The owner can state the status and reason for each of the five choices within five minutes of reading the record.
- **SC-002**: 100% of the five choices have either a selected status with a reason, or an unresolved or blocked status with a named dependency.
- **SC-003**: Every conflict found during the architecture check is either resolved in a recorded decision or listed as an open finding with a proposed change. None are left unrecorded.
- **SC-004**: An inspection of the record finds zero private data items, including in examples.

## Assumptions

- The owner makes the final choice for each of the five items. This feature records choices and their reasons; it does not make them on the owner's behalf.
- The decision record is a reviewable file in the repository, and the owner reads it there.
- This feature needs no real data. Any example used in the record is synthetic.
- Task 2 (proving the Honcho model route) and Task 3 (the runnable skeleton) are separate features. This feature only records their dependency.
- The architecture documents are the baseline. This feature checks choices against them and does not change them.
- No git branch is created for this feature; it is written on the current branch.
