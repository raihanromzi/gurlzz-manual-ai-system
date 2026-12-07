# Hermes: personal assistant system

<p align="center">
  <img src="docs/girl.svg" alt="An ASCII girl whose eyes blink and whose hair sways" width="284">
</p>

A private, single-user assistant. It runs on one Mac as an agent called Hermes, with an Obsidian vault as the source of truth, a localhost dashboard for uploads and reports, and a chat model reached through 9router.

The repository currently holds the approved design and the implementation plan. **There is no application code yet.**

## Status

| Area | State |
| --- | --- |
| Architecture | Updated 2026-12-06 to Mac only, with the chat model reached through 9router. Earlier VPS design replaced. See [docs/architecture.md](docs/architecture.md) |
| Diagram | Updated 2026-12-06 for the Mac-only design. See [docs/architecture-diagram.html](docs/architecture-diagram.html) |
| Implementation plan | Approved by the owner on 2026-12-05. See [tasks/plan.md](tasks/plan.md) |
| Task 1: decisions | Settled: TypeScript, SvelteKit + Svelte 5 + shadcn-svelte, passkey login, JSON fixtures, Mac-only hosting, chat model via 9router (decision 9; decision 8's local model is superseded). The VPS decision is superseded. See [decisions](specs/001-implementation-decisions/decisions.md) |
| Task 2: Honcho route | Proven natively on the Mac (F-11): Honcho → Hermes → 9router (localhost) → provider for chat and memory, and Honcho → local embedder (all-MiniLM-L6-v2, 384 dimensions). A synthetic chat took 14.6 s, and the tool-isolation check passed. Memory: job and food answers pass 12 of 12 with a forced search at four dialectic levels (F-18). An echo loop from stale Honcho env was stopped (F-20). Allergy questions and the "Mira" check pass 12 of 12 on a separate synthetic workspace (F-80). Echo conclusions were deleted (F-73). Telegram is dropped. See [tasks/todo.md](tasks/todo.md) and [architecture-check.md](specs/001-implementation-decisions/architecture-check.md) |
| Task 4: local access | Done (2026-12-06), with the recovery test waived and not passed. Added 2026-12-07: username and password login through Better Auth (F-86); create the owner account with `frontend/scripts/create-dashboard-user.ts`. Passkey sign-in works on the Mac and the phone; the store still holds both passkeys. Services listen on localhost. See [tasks/todo.md](tasks/todo.md) |
| Task 5: vault | Done. The vault is `/Users/raihanromzi/Documents/Hermes/hermes-vault`, a git repository opened in Obsidian. See [tasks/todo.md](tasks/todo.md) |
| Task 6: backup | Removed by the owner (decision 10): no separate backup; the data stays on this Mac. |
| Task 7: consent | Design and state module done on synthetic data; consent wording is a draft not yet agreed by her. See [consent design](specs/001-implementation-decisions/consent-design.md) |
| Task 8: stop and deletion | Done on synthetic data (F-28, F-29, F-30): dashboard stop and delete, Honcho workspace delete behind `HONCHO_DELETE_ENABLED=1`, vault trash by tombstone, git-history check, and a live rehearsal on a throwaway Honcho workspace. Open for Task 9: collection and import gates. The real-data Honcho run is the owner's. See [tasks/todo.md](tasks/todo.md) |
| Task 9: chat import | Done on synthetic data (F-31): text-only WhatsApp import with raw retention and dedupe, behind the session and active consent. A real export is still an owner step. See [tasks/todo.md](tasks/todo.md) |
| Task 11: diary | Done on synthetic data (F-32): daily entry with mood, feelings and notes, autosaved to `vault/diary/`, with version checks. Browser check pending a sign-in. See [tasks/todo.md](tasks/todo.md) |
| Task 12: photo album | Done on synthetic data (F-33): manual JPEG/PNG upload with metadata stripped, stored in `vault/photos/`, album by date and place, served only with a session. Owner decisions: photo deletion scope; the dashboard needs `BODY_SIZE_LIMIT=11M`. See [tasks/todo.md](tasks/todo.md) |
| Task 10: real-data gate | Document written (F-34). Real data is not accepted until the owner closes the gate items. See [specs/001-implementation-decisions/real-data-gate.md](specs/001-implementation-decisions/real-data-gate.md) |
| Task 13: personas | Main Hermes SOUL.md approved and applied to `~/hermes-native/data/SOUL.md` (F-67). Two profiles, `dr-love` and `mr-analytics`, created on the 9router route but not started (F-66); their SOUL drafts still await owner approval. Selected-line context builder with 10 synthetic tests (F-36). No live request trace yet |
| Tasks 16 to 19: critique, reminders, reports, dashboard views | Done on synthetic data (F-42 to F-55). Daily critique, monthly, quarterly and yearly reports run live through 9router on synthetic data (F-82, F-83). Reminders are dashboard-only. Real model runs wait for the privacy and security review (the model choice inside 9router is the owner's). |
| Task 20: runbook | Draft at [docs/runbook.md](docs/runbook.md) (F-37), partly verified |
| Task 14: derived memory | Rebuild module tested against a fake Honcho (F-39). Not run against live Honcho |
| Task 15: analysis | Diary metrics with sample size, confidence and sources (F-39). Interest progress and a personality map built and run on synthetic data (F-82). Relationship mood and growth metrics are not built |
| Tasks 16–19 | Done on synthetic data (F-42 to F-55, F-82, F-83). Real model runs wait for the privacy and security review. See [tasks/todo.md](tasks/todo.md) |
| Design system | Supabase shadcn style and dashboard rules. See [DESIGN.md](frontend/DESIGN.md) |
| CI | GitHub Actions runs verify and the Docker check on every push and pull request. See [ci.yml](.github/workflows/ci.yml) |
| Code, build, tests | Task 3 skeleton in `frontend/` (SvelteKit + TypeScript, synthetic fixtures). `npm run verify` passes. Backend stack and native Mac scripts in `backend/`. See [AGENTS.md](AGENTS.md#commands-verified) |

## How it fits together

- **Obsidian vault on your Mac:** the source of truth. Hermes can read and write only this vault.
- **Dashboard:** runs on the Mac, bound to localhost, with a login. Used for chat uploads, the diary template, photo uploads, and read-only views and reports.
- **Hermes:** the agent. It runs two personas and calls only the chat model through 9router.
- **Chat model:** routed through 9router on localhost to the provider account you set up there. Chat lines and memory extraction leave the Mac for that provider (decision 9).
- **Honcho:** derived memory, self-hosted on the Mac and rebuildable from the vault. Its model calls go through Hermes.
- **No Telegram, no VPS, no Tailscale.** The system runs only on this Mac.

For the full design, read [docs/architecture.md](docs/architecture.md). To run the native Mac stack, see [backend/local/native/README.md](backend/local/native/README.md).

## Getting started

The skeleton runs. Commands are listed in [AGENTS.md](AGENTS.md#commands-verified). The short version:

```bash
cd frontend
npm ci
npm run verify
docker build --target verify -t hermes-dashboard:verify frontend
```

The next implementation tasks are in [tasks/todo.md](tasks/todo.md):

1. Review the open points in [docs/architecture.md](docs/architecture.md) (consent, provider retention, memory quality; backups were removed by decision 10).
2. Prove the Honcho model route with synthetic data.

Use only synthetic data. The plan does not allow real private data until the deletion, consent and provider-retention checks are done.

## Working in this repo

- Read [AGENTS.md](AGENTS.md) first. It holds the project rules and boundaries. `CLAUDE.md` and `AGENT.md` are symlinks to it.
- Read [tasks/plan.md](tasks/plan.md) and [tasks/todo.md](tasks/todo.md) before starting implementation.
- The plan is approved. Work follows its order and checkpoints.
- Keep the approved architecture in `docs/` unchanged unless the change is explicitly requested. Record any conflict you find and propose the change first.
- Never commit secrets, real chat exports, diary entries, photos, or generated private reports.
- Use synthetic fixtures for development and tests.

## Contributing

Propose changes in an issue or pull request. Changes to the architecture need a reviewed decision recorded in `docs/` before any code depends on them.
