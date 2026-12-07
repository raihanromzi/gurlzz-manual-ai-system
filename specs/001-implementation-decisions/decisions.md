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

- **Status**: superseded (2026-12-06) by section 7. The original choice is kept for the record.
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
- **Updated 2026-12-06 (owner)**: Tailscale is dropped, so the login is a passkey on localhost. Browsers treat `http://localhost` as a secure origin, so no HTTPS name is needed. The recovery method is a second passkey on a second device (owner choice). The store allows at most two passkeys and refuses to remove the last one.
- **Still to verify**: a real passkey ceremony on the Mac (not yet run); see [architecture-check.md](architecture-check.md), finding F-2.
- **Updated 2026-12-07 (owner)**: a username and password login is added through Better Auth, next to the passkey. Reason: the dashboard runs only on this Mac, and the owner wants to test it. See F-86 in [architecture-check.md](architecture-check.md).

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
- **Model (2026-12-06, owner approved download)**: `sentence-transformers/all-MiniLM-L6-v2` (Apache-2.0), revision `1110a243fdf4706b3f48f1d95db1a4f5529b4d41`, safetensors weights of 90,868,376 bytes, SHA-256 `53aa5117…d9db` (matches the Hugging Face file ID). Hidden size 384. Stored in `backend/local/embedding-model/` (git-ignored, not committed).
- **Serving (2026-12-06)**: `backend/local/embedder/` runs the model in numpy (no torch) on an OpenAI-compatible `/v1/embeddings` endpoint. It is built on the API image, so it downloads no new packages. Outputs are plausibility-checked (unit norm, similar sentences ~0.85, unrelated ~0.05), not compared to the reference library.

---

## 7. Hosting: Mac only (2026-12-06)

- **Status**: selected
- **Choice**: the whole system runs on the owner's Mac. There is no VPS, no Tailscale, and no Telegram. The dashboard is the interface, and it is reached only from the Mac.
- **Reason**: The owner wants the system offline for privacy. Nothing leaves the Mac except what the owner chooses to export. Section 3 (VPS) and the Tailscale parts of section 1 and section 4 are superseded by this entry.
- **Architecture requirement satisfied**: none of the approved VPS rules apply. The Mac-only rules are: no public ports, Docker services on an internal network, and the dashboard requires login. Each of these is re-checked in the Mac setup.
- **Open**: the approved architecture docs (`docs/architecture.md`, `docs/architecture-diagram.html`) still describe the VPS. They need a rewrite, which the owner should review before it is merged.

---

## 8. Chat model: local model server (2026-12-06)

- **Status**: superseded by decision 9 (2026-12-06). The local model server is removed.
- **Choice**: `qwen2.5:7b-instruct`, served locally on the Mac, with a 64K-context variant (`qwen2.5-hermes-64k`) because Hermes requires at least 64K. Anthropic is removed as a provider and as a fallback.
- **Reason**: The owner wants no model calls outside the Mac. The 7B model fits on 18 GB of memory. Its memory-extraction quality is not yet tested, so this is an open risk.
- **Architecture requirement satisfied**: the "only Anthropic caller" rule in `CLAUDE.md` no longer applies, because there is no provider outside the Mac. The "send only task-relevant lines" rule still stands.
- **Open**:
  - Memory-extraction quality (the Honcho deriver) is untested with the local model. It needs a synthetic test before real chats are used.
  - Consent text in `docs/architecture.md` says chats go to Anthropic. It must be updated, and the owner decides whether re-consent is needed.
  - Docker's memory limit (7.7 GB) is too low for the 64K variant. It must be raised to about 12 GB.

## 9. Chat model: 9router on localhost (2026-12-06)

- **Status**: selected by the owner
- **Choice**: Hermes calls the chat model through 9router, an OpenAI-compatible router on `http://127.0.0.1:20128/v1`. The active route is `Production Key/deepseek-v4-flash`. The earlier Codex (ChatGPT) route, `cx/gpt-5.6-terra`, is inactive in 9router and is no longer used by Hermes. The local 7B model is removed. Anthropic API is not used.
- **Model selection (owner, 2026-12-07)**: the default model is `deepseek-v4-flash`. If it is not available, 9router may select another model that is available. The owner chooses the models in 9router; this system does not set them. Any model 9router selects is covered by the review of its provider's terms (see the open items below).
- **Reason**: The owner already pays for ChatGPT Pro and Gemini AI Pro. Pay-per-token APIs were not wanted, and local inference slowed the Mac (about 2.2 GB for the model runner).
- **Privacy change**: Chat lines and memory extraction now leave the Mac for the provider behind 9router. This supersedes decision 8's "nothing leaves the Mac" rule. Embeddings and the Postgres and Redis stores stay local.
- **Safeguards applied**: 9router was restarted bound to `127.0.0.1` only. Its listener had been on all interfaces. The key is in `~/hermes-native/secrets/ninerouter.env` (chmod 600, outside the repo) and is never committed.
- **Open**:
  - The Codex login in 9router is under an address that is not the owner's own. Confirm the owner controls that account before any real chat is sent through it.
  - Check the provider's terms for using a consumer subscription through a third-party router.
  - Her consent was given for cloud analysis at the start, but the consent text in `docs/architecture.md` must be re-checked with the owner.
  - Memory-extraction quality through the new model is untested. Run synthetic chats first.

## 10. No separate encrypted backup (2026-12-06)

- **Status**: selected by the owner. This removes a safeguard the architecture previously required.
- **Choice**: no separate encrypted backup disk. The owner runs the system on this Mac only and keeps the data here. Task 6 (encrypted backup and restore) is removed from the plan.
- **Reason**: the owner chose to be responsible for keeping the data on the Mac and did not want to attach an external disk.
- **Consequences**:
  - The vault has one copy, with git history on the same disk. A disk failure, theft or accidental deletion of the whole folder loses the data.
  - Tasks 7, 8 and 10 no longer depend on Task 6. The deletion inventory still lists "encrypted backups"; none exist, so nothing is listed for them.
  - FileVault must stay on (checked on 2026-12-06: on).
- **Open**: the owner accepts the loss risk. Revisit if the data becomes irreplaceable or a second Mac or disk is added.


## 11. Chat files stay out of vault git history (2026-12-06)

- **Status**: selected by the owner.
- **Choice**: `chats/` (raw and normalized exports) is in the vault's `.gitignore`, and a pre-commit hook refuses any staged chat file. Chats are never committed, so a deletion request has nothing in git history to rewrite.
- **Reason**: a deleted file stays in git history, so deletion would not be complete, and restoring from history would bring deleted chats back (see `consent-design.md`).
- **Consequence**: chat files exist only as plain files on the Mac, so they are not versioned. A deletion removes them outright (Task 8). Diary and reports remain under git.
- **Applied**: the vault repository in `~/Documents/Hermes/hermes-vault` (commit `63160e5`). The hook is in `.git/hooks` and is not versioned.
