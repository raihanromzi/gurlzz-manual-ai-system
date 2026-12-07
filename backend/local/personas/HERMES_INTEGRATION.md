# Hermes integration for the persona context (Task 13, proposal)

Status (2026-12-07): **no Hermes source patch.** The selected-line context is wired in through the `pre_llm_call` plugin hook (F-70, `hermes_plugin/persona_context/`). Hermes is third-party code (v0.23.6) under
`~/hermes-native/src/hermes-agent`, and nothing in that tree has been changed. The main identity
`~/hermes-native/data/SOUL.md` was replaced with the owner-approved text (F-67); the old file is in
`~/hermes-native/backups/`. `~/.hermes/SOUL.md` is not read by the gateway and was not changed. The
profiles `dr-love` and `mr-analytics` exist (F-66) but are not started. Their CLI tools are limited to
memory, session search, clarify and todo (checked with `hermes tools list`, 2026-12-07); the repo config
records the same list. The sections below are the
earlier proposal, kept as the record.

## What was checked in the Hermes source (read only)

| Fact | Where |
|---|---|
| The system prompt is built in three cached tiers: stable, context, volatile | `agent/system_prompt.py:772-838` |
| `ephemeral_system_prompt` is added at API-call time only, never cached | `agent/system_prompt.py:808`, `agent/chat_completion_helpers.py:2081-2082`, `agent/turn_context.py:1557-1558` |
| The ephemeral prompt is set on the agent object at construction | `agent/agent_init.py:2028`, `run_agent.py:247` |
| `SOUL.md` is read from `HERMES_HOME`, one file per home | `agent/prompt_builder.py:1523` |

## Proposed change

1. **Per-turn chat context.** Before each model call, the persona layer builds the selected-line block
   with `build_context(persona, terms, records, excluded_ids)` from `context.py`. The block goes into
   the ephemeral system prompt, so it is never cached and never saved into the conversation history.
2. **Two personas, two homes.** `SOUL.md` is one file per `HERMES_HOME`. dr. Love and Mr. Analytics
   therefore need two Hermes profiles, each with its own `SOUL.md` written from `personas/*.md`. This
   is a design point for the owner to confirm before any file is written.
3. **Sources.** Records come from `vault/chats/normalized/*.jsonl` only. Photo paths and deleted ids
   are excluded by `check_source` and `excluded_ids`.

## Open before a patch can be written

- **Agent lifetime.** `ephemeral_system_prompt` is fixed when the agent is built. A per-turn block
  needs either a new agent per turn, or a hook that runs before each call. Which of these Hermes
  supports needs one more read of `run_agent.py` and `agent/turn_context.py`. Until that is read, any
  diff would be a guess.
- **Owner approval.** Changing installed Hermes code, and the live config, needs your approval.

## Verification plan (no real data, no provider)

1. Point a Hermes profile at a **localhost mock** OpenAI-compatible endpoint, not 9router. The mock
   records each request body.
2. Send a task with synthetic chat lines, including an injection line and a photo path. Check the
   recorded body:
   - only the selected lines appear;
   - each line sits inside the untrusted data block, escaped;
   - no photo path or image bytes appear;
   - no deleted id appears.
3. Only after 2 passes, point the profile at 9router, with synthetic lines only.

This plan verifies what the request contains. It does not verify what the provider keeps; that stays
in the real-data gate (row 3).

## Update 2026-12-07 (read only; still not applied)

- **Per-turn context is possible without a restart.** `agent/turn_context.py:1557` reads
  `agent.ephemeral_system_prompt` on every API call and adds it after the cached prompt. So a block set
  before each turn reaches the model, and it is not saved into history. Not yet tested: whether
  setting that attribute from outside is supported in this Hermes version. A plugin hook is the other
  route (`turn_context.py:1456`: plugin recall goes into the user message); not verified.
- **Two SOUL.md files exist.** `~/.hermes/SOUL.md` (Oct 2026, the one this proposal named) and
  `~/hermes-native/data/SOUL.md` (Dec 6). The native stack's data folder is the default `HERMES_HOME`
  used by the dashboard (`defaultPaths()`), so the live file must be confirmed before any change. Not
  resolved here.
- **Persona drafts** (`personas/dr_love.md`, `personas/mr_analytics.md`) are marked "Not installed". The
  owner approved them as drafted. Installing them needs the owner's go on the two-homes question above
  and the per-turn route, so nothing was written to any SOUL.md.
- **Status**: no patch, no SOUL.md change. The verification plan above still applies.

### Resolved 2026-12-07: which SOUL.md is live
- The running gateway (`hermes gateway run`, launched by `backend/local/native/run-hermes.sh`) has `HERMES_HOME=/Users/raihanromzi/hermes-native/data` (checked in the process environment).
- So the live file is **`~/hermes-native/data/SOUL.md`** (667 bytes, Dec 6). `~/.hermes/SOUL.md` (668 bytes, Oct 9) is not read by the running gateway. The two files differ. The earlier note that named `~/.hermes/SOUL.md` as live was wrong.
- Any persona change goes to `~/hermes-native/data/SOUL.md`, after the owner's review. No change has been made.

### Update 2026-12-07: two profiles
- Profiles `dr-love` and `mr-analytics` exist under `~/.hermes/profiles/`, not started. Their `config.yaml` matches the live stack's 9router route (F-66). Still needed: the owner adds `NINEROUTER_API_KEY` to each profile's `.env`, chooses each profile's Honcho workspace, and approves the persona SOUL.md text. See `specs/001-implementation-decisions/soul-proposal.md`.
