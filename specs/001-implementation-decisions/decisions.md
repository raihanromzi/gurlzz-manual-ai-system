# Implementation Decisions

**Feature**: [spec.md](spec.md) | **Data model**: [data-model.md](data-model.md) | **Date**: 2026-12-05

## How to read this record

Each entry has one status, defined in [data-model.md](data-model.md) (`Decision.status`):

- **selected**: the owner has chosen it. The reason and the architecture requirement it satisfies are given.
- **unresolved**: the owner has not chosen it yet. The dependency and the task that resolves it are given.
- **blocked**: a check found a conflict with the approved architecture. It stays blocked until the conflict is resolved.
- **superseded**: replaced by a newer entry. The earlier reason is kept.

Entries are never deleted.

---

## 1. Dashboard framework

- **Status**: selected
- **Choice**: SvelteKit with Svelte 5, using shadcn-svelte components and Tailwind CSS
- **Reason**: The owner chose it for speed. SvelteKit adds server load functions and form actions, and an adapter for a Node server, which suits a private dashboard on the VPS. Svelte 5 runes keep client code small. shadcn-svelte copies component source into the repository, so no runtime UI dependency is added. See [research.md](research.md), Decision 1.
- **Architecture requirement satisfied**: the dashboard is hosted on the VPS, reached through Tailscale, and requires login (`docs/architecture.md`, "Dashboard" and "Security"). The private bind address is still to be verified; see [architecture-check.md](architecture-check.md), finding F-1.

---

## 2. Programming language

- **Status**: unresolved
- **Dependency**: the owner confirms the language. TypeScript is proposed, because SvelteKit and shadcn-svelte both document it and type checking catches privacy-boundary mistakes early.
- **Resolving task**: task 1 in `tasks/todo.md`

---

## 3. VPS and operating system

- **Status**: unresolved
- **Dependency**: the owner selects the VPS provider and operating system. The architecture requires SSH keys only, no password or root login, and no public ports (`docs/architecture.md`, "Security").
- **Resolving task**: task 1 in `tasks/todo.md`

---

## 4. Authentication approach

- **Status**: unresolved
- **Dependency**: the owner selects the login method. The architecture requires a login in addition to Tailscale (`docs/architecture.md`, "Dashboard").
- **Resolving task**: task 1 in `tasks/todo.md`

---

## 5. Fixture format

- **Status**: unresolved
- **Dependency**: the owner selects the format for synthetic chats, diary entries, and photos. Fixtures must contain no real data (constitution, principle V).
- **Resolving task**: task 1 in `tasks/todo.md`
