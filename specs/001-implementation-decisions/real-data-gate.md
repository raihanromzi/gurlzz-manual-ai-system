# Real-data gate (Task 10)

Status as of 2026-12-07. No real chat export, diary entry or photo has been loaded. This gate is the
checklist for allowing real data. Each row shows what was verified, on what evidence, and what is
still the owner's to do. A row marked **Owner** is not something the build can close.

| # | Prerequisite | Status | Evidence | Owner action |
|---|---|---|---|---|
| 1 | FileVault on the Mac | Verified 2026-12-07 | `fdesetup status` returns "FileVault is On." | None unless it changes |
| 2 | Consent wording agreed by her | **Done 2026-12-07** (F-62, F-63) | She said yes; the agreement is recorded in the dashboard for text `2026-12-07-en`, and the consent state is active | None unless the text changes or she withdraws |
| 3 | Provider retention and disclosure for the chat model | **Option B chosen by owner; terms not verified in writing** | The route sends chat lines to a third-party relay (`api.kelontongai.id`), not to DeepSeek directly. The relay's privacy page was read (updated 24 Jul 2026); written answers from the relay were not obtained. DeepSeek's published terms give no retention period and state that API inputs may be used for training; no API opt-out is stated. See [provider-retention-review.md](provider-retention-review.md) | **Owner**: the model choice inside 9router is the owner's. Disclosure to her follows that choice. Privacy and security review still gates real chats |
| 4 | Stop stops collection and blocks new import | Verified on synthetic data | F-27 to F-28; consent state tests | None |
| 5 | Deletion removes every listed local copy | Verified on synthetic data | F-27, F-30; deletion tests; trash removal by tombstone; git check refuses chat files in vault history (decision 11) | None |
| 6 | Honcho deletion works and is refused unless enabled | Verified on a throwaway workspace | F-29, F-30; live rehearsal `HONCHO_REHEARSAL=1` on `rehearsal-<time>`; the real `hermes` workspace was not touched | **Owner**: decide whether to enable `HONCHO_DELETE_ENABLED=1` for her real data (permanent) |
| 7 | Echo conclusions in Honcho | **Open decision** | F-20 | **Owner**: delete them or keep them (permanent if deleted) |
| 8 | Chat import dedupe, raw retention and refusal after deletion | Verified on synthetic data | F-31; 11 import and parser tests | Run one real export only after rows 2, 3 and 9 |
| 9 | Dashboard sign-in (passkey) and session limits | Verified by unit tests; **not checked in a browser** | Route tests refuse calls without a session; browser check needs a passkey sign-in | **Owner**: sign in once in the browser for the browser check |
| 10 | Body size limit for real uploads | **Not set in any script** | Adapter default is 512 KB. Chat import needs `BODY_SIZE_LIMIT=5M`; photos need `BODY_SIZE_LIMIT=11M`. The native scripts do not start the dashboard | Set on the start command before any real upload; Task 20 adds it to the runbook |
| 11 | Photos in the deletion scope | **Open decision** | F-33; photos are not in `DELETION_CATEGORIES` | **Owner**: add photos to full deletion, or keep them separate |
| 12 | Backups | Not applicable | Decision 10: no backup; the owner accepts the loss risk | None |
| 13 | Time Machine or other backups of the vault | **Owner answer 2026-12-07: no** (Time Machine does not back up the vault) | Owner decision (F-72). Deleted vault copies are not in Time Machine. Other backups not checked | None for Time Machine. Confirm no other backup tool covers `~/Documents/Hermes` |
| 14 | Copies held by the model provider and by Telegram | Not deletable by the app | Telegram is not used now; provider copies cannot be deleted by us | **Owner**: state this in the consent wording (row 2) |

## Gate result

Real data is **not** accepted. Rows 2, 3, 6 (decision on real Honcho deletion), 7, 9, 10, 11 and 13 must
be closed by the owner first. Rows 1, 4, 5, 8 and 12 are verified on synthetic data.

## How to check the synthetic evidence again

Run from `frontend/`: `npm run verify` (lint, type check, tests, build). The live Honcho rehearsal is
opt-in: `HONCHO_REHEARSAL=1 npx vitest run src/lib/server/deletion/rehearsal.live.test.ts`. It uses a
throwaway workspace only.
