# Consent state and deletion scope (Task 7 design)

Status: design and state module done on synthetic data (2026-12-06). Code: `frontend/src/lib/server/consent/consent.ts`, tests in `consent.test.ts` (11 pass). Nothing here is connected to real data yet. The consent wording is still a draft (`consent-draft.md`).

## States
- `pending`: no agreement yet. Nothing is collected or analysed.
- `active` (with a consent version): collection and analysis allowed.
- `stopped` (remembers the last version): collection and analysis blocked. Agreeing again needs a new version.

Events: `agree(version)` (from pending or stopped), `stop` (from active only). Refused transitions throw `ConsentError`, so an impossible state cannot be written.

## Deletion scope
- Full request: every category in `DELETION_CATEGORIES`.
- Partial request: only the named categories. An empty or unknown list is refused.
- Categories: `vault_chats`, `diary`, `raw_exports`, `vault_history` (git history), `analysis_reports`, `honcho_memory`, `hermes_memory`, `hermes_logs`, `trash`.
- The diary is a category (`diary`, added by F-48) and is in every full deletion. Provider-side copies are not a category: the system cannot delete them, and the consent text says so.
- Stop does not delete. Deletion does not change the consent state unless the request also stops.

## What the consent log stores
Only `at`, `event` (`agree`, `stop`, `delete`), `version` (for agree) and `scope` (for delete). No message text, names, counts of her words, or file paths. The log never holds the data it refers to.

## What is visible in reports
- Her reports (overview and mood graph of the owner's diary) are readable by her through the owner.
- Coaching for the owner is excluded from anything she reads.
- After a stop, reports stop writing about her. Existing reports are removed under a full deletion.

## Risk found in this design (resolved by decision 11): git history keeps deleted chats
The vault is a git repository (Task 5). If a chat file is ever committed, deleting the file leaves it in history, which breaks the deletion promise and also makes "restore from history" bring deleted data back.
- Options: (a) never commit chat files, by ignoring `chats/` in the vault `.gitignore` and keeping them out of history; (b) rewrite history when a deletion includes `vault_history`.
- **Decided (decision 11)**: option (a). `chats/` is git-ignored in the vault, and a pre-commit hook refuses staged chat files. `vault_history` stays in the deletion scope for any other file, but it is not needed for chats.

## Not yet decided
- Consent wording and whether she agrees again (`consent-draft.md`, open points).
- Honcho deletion: wired as a whole-workspace delete (F-29, F-30), off until the owner sets `HONCHO_DELETE_ENABLED=1`. Her data is not separable by peer in Honcho today, so a per-item delete is not possible. A write to a deleted workspace recreates it empty (F-30). Hermes memory files and logs are wired. Vault trash is removed by tombstone match (F-30).
