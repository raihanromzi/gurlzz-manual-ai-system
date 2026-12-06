# Data Model: Implementation Decisions Record

**Feature**: [spec.md](spec.md) | **Date**: 2026-12-05

This feature stores no private data. The record is a reviewable Markdown file. These entities
describe its structure, taken from the spec's Key Entities.

## Decision

One implementation choice.

| Field | Type | Rules |
| --- | --- | --- |
| `name` | text | One of: language, dashboard framework, VPS and OS, authentication approach, fixture format |
| `status` | enum | `selected`, `unresolved`, `blocked`, `superseded` |
| `choice` | text | Required when `selected`. The option picked. |
| `reason` | text | Required when `selected`. Why it was picked. |
| `architecture_requirement` | text | Required when `selected`. The `docs/architecture.md` requirement it satisfies. |
| `dependency` | text | Required when `unresolved` or `blocked`. What must be decided or proven. |
| `resolving_task` | text | Required when `unresolved` or `blocked`. Task in `tasks/todo.md` that resolves it. |
| `supersedes` | reference | Required when `status` is `superseded` for the newer entry. Keeps the earlier reason. |

Transitions: `unresolved` → `selected` (owner decision); `unresolved` → `blocked` (a check finds a
conflict); `selected` → `superseded` (owner changes it, by adding a new entry that points back).
Entries are never deleted.

## Architecture finding

A conflict between a decision and the approved architecture.

| Field | Type | Rules |
| --- | --- | --- |
| `decision` | reference | The `Decision` affected |
| `architecture_section` | text | The section of `docs/architecture.md` |
| `conflict` | text | What does not match |
| `proposed_change` | text | The change proposed, not applied |
| `owner_status` | enum | `open`, `accepted`, `rejected` |

## Current record (initial state)

| Decision | Status | Notes |
| --- | --- | --- |
| Dashboard framework | `selected` | SvelteKit + Svelte 5 + shadcn-svelte, chosen by the owner |
| Programming language | `selected` | TypeScript, chosen by the owner |
| VPS and OS | `superseded` | Superseded 2026-12-06 (decision 7): Mac only, no VPS. The earlier Ubuntu 24.04 choice is no longer used |
| Authentication approach | `selected` | Passkeys, chosen by the owner; verify HTTPS and recovery in task 4 (F-2) |
| Fixture format | `selected` | JSON, chosen by the owner; must be synthetic |
