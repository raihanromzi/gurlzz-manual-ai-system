# Hermes integration for the persona context (Task 13, proposal)

Status: **proposal, not applied, no patch yet.** Hermes is third-party code (v0.23.6) under
`~/hermes-native/src/hermes-agent`. Nothing in that tree has been changed. The live `~/.hermes/SOUL.md`
has not been changed either.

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
