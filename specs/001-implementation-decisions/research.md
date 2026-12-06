# Research: Implementation Decisions Record

**Feature**: [spec.md](spec.md) | **Date**: 2026-12-05

## Svelte MCP status

The Svelte MCP tools (`list-sections`, `get-documentation`, `svelte-autofixer`, `playground-link`)
are **not connected** in this session. `npx sv add ai-tools` needs an existing SvelteKit project,
and the repository has none yet. The research below uses the current Svelte and shadcn-svelte
documentation read directly from `svelte.dev` and `shadcn-svelte.com`. Re-run the MCP-based check
once the MCP is connected and the first Svelte code exists.

## Decision 1: Dashboard framework

- **Decision**: SvelteKit with Svelte 5 for the dashboard, using shadcn-svelte for UI components.
- **Rationale**: The owner chose Svelte for speed. SvelteKit adds server load functions, form
  actions, and an adapter for a Node server, which fits the private VPS dashboard. Svelte 5 runes
  (`$state`, `$derived`, `$props`) keep client code small. shadcn-svelte copies component source
  into the repository, so the owner controls the code and no runtime UI dependency is added.
- **Alternatives considered**:
  - React with Next.js: larger client bundles and more runtime, which works against the speed goal.
  - Plain Svelte without SvelteKit: no routing, server load, or form actions, so the server and
    authentication boundaries would have to be built by hand.
  - Other UI kits: not chosen by the owner. shadcn-svelte keeps the code in the repository.

**Verified facts (from the docs)**:
- Create the project with `npx sv create my-app --add tailwindcss`.
- Initialize shadcn-svelte with `npx shadcn-svelte@latest init`, then add components with
  `npx shadcn-svelte@latest add <name>`.
- The current CLI supports Tailwind v4 and Svelte 5 for new installs.
- For deployment on a Node server, use `@sveltejs/adapter-node`, then `npm run build` and `node build`.

**Unverified (not read verbatim)**:
- Exact titles of the form-actions and streaming pages.
- The docs have no dedicated performance page. Speed levers (prerender, SSR/CSR page options,
  streaming load) are from the page-options and load docs, to be confirmed when implemented.
- Remote functions are experimental and opt-in. They are not part of this decision.

## Decision 2: Programming language

- **Decision**: TypeScript (owner's choice).
- **Rationale**: SvelteKit and shadcn-svelte both document TypeScript usage. Type checks help catch
  mistakes at privacy boundaries early.

## Decision 3: VPS and operating system

- **Decision (superseded 2026-12-06, decision 7)**: the system runs on the owner's Mac only. No VPS and no Ubuntu host are needed. The earlier choice of Ubuntu 24.04 LTS is no longer used.
- **Rationale (historical)**: the VPS design needed a long-term-support Linux host with Docker and Tailscale. Both are dropped.

## Decision 4: Authentication approach

- **Decision**: Passkeys (WebAuthn), in addition to Tailscale (owner's choice).
- **Rationale**: Phishing-resistant, with no password to store.
- **Verify in task 4**: passkeys need a secure origin (HTTPS under a stable tailnet name), and a
  recovery method for losing every passkey device.

## Decision 5: Fixture format

- **Decision**: JSON (owner's choice).
- **Rationale**: Easy to validate and to generate with scripts. Fixtures must still be synthetic.

## Architecture check (User Story 2)

| Choice | Check against `docs/architecture.md` | Result |
| --- | --- | --- |
| SvelteKit + adapter-node | Dashboard is on the VPS behind Tailscale and login. Node server binds privately; no public port (principle II). | Pass if the bind address is private. Verify in task 4 (F-1). |
| shadcn-svelte | Component source copied into the repo. No external UI service. | Pass |
| Ubuntu 24.04 LTS | Supports the SSH-key-only, no-root, no-public-port rules. | Pass; configure in task 4 |
| Passkey login | Login in addition to Tailscale, as the architecture requires. Needs HTTPS under a tailnet name and recovery (F-2). | Pass, conditional |
| Chat import as a write path | Dashboard upload is the import write path (architecture: dashboard chat upload). | Pass; validation and dedup belong to task 9. |
| Remote functions (experimental) | Would add a new server call surface. | Not selected. Use form actions and load functions. |

Findings are listed in [architecture-check.md](architecture-check.md).
