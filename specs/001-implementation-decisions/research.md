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

- **Decision**: Unresolved. SvelteKit is commonly written in TypeScript, but the owner has not
  confirmed it. This is recorded as unresolved with the dependency "owner confirms language" (FR-003).
- **Rationale for leaving open**: The spec requires the owner to make the choice, not the plan.
- **Proposed for confirmation**: TypeScript, because SvelteKit and shadcn-svelte both document
  TypeScript usage and type checking catches privacy-boundary mistakes early.

## Decision 3: VPS and operating system

- **Decision**: Unresolved. Dependency: owner selects the VPS provider and OS (task 1).

## Decision 4: Authentication approach

- **Decision**: Unresolved. The architecture requires a login in addition to Tailscale. The
  method (for example email and password, or an identity provider) is not chosen. Dependency:
  owner selects the method (task 1).

## Decision 5: Fixture format

- **Decision**: Unresolved. Dependency: owner selects the format for synthetic chats, diary
  entries, and photos (task 1). The format must contain no real data (constitution, principle V).

## Architecture check (User Story 2)

| Choice | Check against `docs/architecture.md` | Result |
| --- | --- | --- |
| SvelteKit + adapter-node | Dashboard is on the VPS behind Tailscale and login. Node server binds privately; no public port (principle II). | Pass if the bind address is private. Must be verified in task 4. |
| shadcn-svelte | Component source copied into the repo. No external UI service. | Pass |
| Chat import as a write path | Dashboard upload is the import write path (architecture: dashboard chat upload). | Pass; validation and dedup belong to task 9. |
| Remote functions (experimental) | Would add a new server call surface. | Not selected. Use form actions and load functions. |

No conflicts with the approved architecture were found. No findings need an owner decision beyond
the unresolved choices above.
