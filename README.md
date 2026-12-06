# Hermes: personal assistant system

<p align="center">
  <img src="docs/girl.svg" alt="An ASCII girl whose eyes blink and whose hair sways" width="284">
</p>

A private, single-user assistant. It runs on a rented VPS as a Docker agent called Hermes, with an Obsidian vault as the source of truth, a dashboard for uploads and reports, and Telegram for commands and reminders.

The repository currently holds the approved design and the implementation plan. **There is no application code yet.**

## Status

| Area | State |
| --- | --- |
| Architecture | Approved. See [docs/architecture.md](docs/architecture.md) |
| Diagram | See [docs/architecture-diagram.html](docs/architecture-diagram.html) |
| Implementation plan | Approved by the owner on 2026-12-05. See [tasks/plan.md](tasks/plan.md) |
| Task 1: decisions | In progress. Settled: TypeScript, SvelteKit + Svelte 5 + shadcn-svelte, Ubuntu 24.04 LTS, passkey login, JSON fixtures. Open: VPS provider. See [decisions](specs/001-implementation-decisions/decisions.md) |
| Task 2: Honcho route | Partly proven locally: Honcho → Hermes → mock for chat, and Honcho → local embedder (all-MiniLM-L6-v2, 384 dimensions) for embeddings. The Honcho plugin is tested locally: messages are stored in Honcho and the outbound route is blocked. Telegram was tested locally against a fake Bot API: the allowed user gets replies and an unauthorized sender is blocked. Real Telegram is not tested. See [tasks/todo.md](tasks/todo.md) and [architecture-check.md](specs/001-implementation-decisions/architecture-check.md) |
| Tasks 4–20 | Not started. See [tasks/todo.md](tasks/todo.md) |
| Design system | Binance reference and dashboard rules. See [DESIGN.md](frontend/DESIGN.md) |
| CI | GitHub Actions runs verify and the Docker check on every push and pull request. See [ci.yml](.github/workflows/ci.yml) |
| Code, build, tests | Task 3 skeleton in place (SvelteKit + TypeScript, synthetic fixtures). `npm run verify` and the Docker harness pass. See [AGENTS.md](AGENTS.md#commands-verified) |

## How it fits together

- **VPS vault:** the source of truth. Hermes can read and write only this vault.
- **Obsidian vault on your Mac:** a copy kept in sync by Syncthing over Tailscale.
- **Dashboard:** on the VPS, behind Tailscale and a login. Used for chat uploads, the diary template, photo uploads, and read-only views and reports.
- **Hermes:** the agent. It runs two personas and is the only component that calls the Anthropic API.
- **Honcho:** derived memory, self-hosted and rebuildable from the vault. Its model calls go through Hermes.
- **Telegram:** a private bot for commands, summaries and the nightly diary reminder.

For the full design, read [docs/architecture.md](docs/architecture.md).

## Getting started

The skeleton runs. Commands are listed in [AGENTS.md](AGENTS.md#commands-verified). The short version:

```bash
npm ci
npm run verify
docker build --target verify -t hermes-dashboard:verify .
```

The next implementation tasks are in [tasks/todo.md](tasks/todo.md):

1. Finish Task 1: choose the VPS provider.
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
