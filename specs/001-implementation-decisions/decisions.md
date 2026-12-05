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

- **Status**: selected
- **Choice**: TypeScript
- **Reason**: The owner chose it. SvelteKit and shadcn-svelte both document TypeScript, and type checks catch mistakes at privacy boundaries early (for example, a field that should never reach the model).
- **Architecture requirement satisfied**: none directly. This is an implementation choice that supports constitution principles II and IV.

---

## 3. VPS and operating system

- **Status**: selected
- **Choice**: Ubuntu 24.04 LTS on a rented VPS. The provider is not yet chosen; it does not change the OS decision.
- **Reason**: The owner chose it. It has long-term support and is widely documented for Docker and Tailscale.
- **Architecture requirement satisfied**: the security rules in `docs/architecture.md`, "Security": SSH keys only, no password or root login, and no public ports. These are set up in task 4.
- **Dependency still open**: the provider. It is needed before task 2 (Honcho proof), since that task runs on the VPS.

---

## 4. Authentication approach

- **Status**: selected
- **Choice**: passkeys (WebAuthn) for the dashboard login, in addition to Tailscale.
- **Reason**: The owner chose it. A passkey is phishing-resistant and leaves no password to store or leak.
- **Architecture requirement satisfied**: the dashboard requires a login in addition to Tailscale (`docs/architecture.md`, "Dashboard").
- **Conditions to verify in task 4** (see [architecture-check.md](architecture-check.md), finding F-2):
  - Passkeys need a secure origin. The dashboard must be served over HTTPS under a stable tailnet name.
  - Losing every passkey device must not lock the owner out. A recovery method must be set up and tested.

---

## 5. Fixture format

- **Status**: selected
- **Choice**: JSON
- **Reason**: The owner chose it. JSON is easy to validate in tests and easy to generate with scripts.
- **Architecture requirement satisfied**: fixtures must be synthetic (constitution, principle V). JSON fixtures can hold only synthetic values by design of the fixture generator, which is verified in task 3.

---

## 6. Embedding vector size

- **Status**: selected for the local stack (2026-12-06); production size follows the same choice
- **Choice**: 384 dimensions. Honcho's embedding column is migrated from `vector(1536)` to `vector(384)` with `scripts/configure_embeddings.py`.
- **Reason**: The owner chose it. A 384-value local model runs in less memory and faster than a 1536-value model. The migration was tested on the local stack (see [architecture-check.md](architecture-check.md), finding F-4).
- **Model (2026-12-06, owner approved download)**: `sentence-transformers/all-MiniLM-L6-v2` (Apache-2.0), revision `1110a243fdf4706b3f48f1d95db1a4f5529b4d41`, safetensors weights of 90,868,376 bytes, SHA-256 `53aa5117…d9db` (matches the Hugging Face file ID). Hidden size 384. Stored in `docker/local/embedding-model/` (git-ignored, not committed).
- **Serving (2026-12-06)**: `docker/local/embedder/` runs the model in numpy (no torch) on an OpenAI-compatible `/v1/embeddings` endpoint. It is built on the API image, so it downloads no new packages. Outputs are plausibility-checked (unit norm, similar sentences ~0.85, unrelated ~0.05), not compared to the reference library.
