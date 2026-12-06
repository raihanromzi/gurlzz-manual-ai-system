# Quickstart: Review the Implementation Decisions Record

> **Superseded in part (2026-12-06, decisions 7, 8 and 9):** the VPS, Tailscale and Telegram parts of this record no longer apply. The system runs on the Mac only. Current status: `tasks/todo.md`.

**Feature**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Use this guide to check that the record meets the spec. It runs no code.

## Prerequisites

- The repository is checked out on `main` (or on `001-implementation-decisions`).
- The owner has read [docs/architecture.md](../../docs/architecture.md).

## 1. Check the five entries exist

Open [data-model.md](data-model.md) and confirm the initial record lists all five decisions:
language, dashboard framework, VPS and OS, authentication approach, and fixture format.

Expected: each row has a status of `selected` or `unresolved`.

## 2. Check a selected entry

The dashboard framework is `selected`: SvelteKit with Svelte 5 and shadcn-svelte.

Expected: [research.md](research.md) gives the reason, and the architecture check table names
the requirement it satisfies.

## 3. Check an unresolved entry

Language, VPS and OS, authentication, and fixture format are `unresolved`.

Expected: each has a named dependency (the owner's decision) and a resolving task.

## 4. Check the privacy scan

Search the record for private content. The record should contain none.

```bash
cd /Users/raihanromzi/Documents/Development/gurlzz-manual-ai-system
grep -rInE "[0-9]{3,}|@|\.jpg|\.png|diary" specs/001-implementation-decisions/
```

Expected: any match is a synthetic example, a spec ID, or a date, not private data. Review each
match by hand.

## 5. Check the approved architecture is unchanged

```bash
cd /Users/raihanromzi/Documents/Development/gurlzz-manual-ai-system
git diff --stat HEAD -- docs/
```

Expected: no output, because this feature does not touch `docs/`.

## Not covered by this guide

- The Svelte MCP checks (`svelte-autofixer`, `playground-link`) need the MCP connected and Svelte code
  written. They belong to the task that writes that code.
- The "fast app" target is measured on the dashboard in a later task.
