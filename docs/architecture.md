# Hermes Agent Architecture (Mac only, chat model via 9router)

Updated 2026-12-06 for the owner's decisions 7, 8 and 9 in `specs/001-implementation-decisions/decisions.md`. The VPS, Tailscale, Syncthing, Telegram and Anthropic parts of the earlier design are replaced by the Mac-only design below. The chat model is now reached through 9router (decision 9), so chat lines leave the Mac for that provider.

## Purpose and users
- Hermes is your personal agent. It has two personas and three goals:
  1. Understand her better.
  2. Build a relationship strategy with her.
  3. Track your own growth.
- You are the only user.
- She knows about and agrees to each feature in this doc.

## Personas
- **dr. Love** (`personas/dr_love.md`): your relationship coach. It writes her personality map, deep-talk questions, relationship mood stats, and relationship coaching. It is an agent persona that helps you, not a profile of a person.
- **Mr. Analytics** (`personas/mr_analytics.md`): the dashboard persona. It produces her interest metric and progress, important notes about her, your diary logs, your growth tracker, and the monthly report.
- Both personas read the same vault and write the periodic reports (monthly, quarterly, yearly) together. Each persona file sets its own rules and scope.

## Features
**About her** (she knows and agrees to each):
- Her interest metric and progress.
- Personality map and deep-talk questions.
- Relationship mood stats.
- Relationship coaching (dr. Love).
- Daily critique of her chats for analysis.
- Date album: date locations are gathered into a digital album about her. The album is built and viewed only in the dashboard.
- Reports: monthly, quarterly and yearly. Each is an animated landing page written by dr. Love and Mr. Analytics together.

**About you:**
- Growth tracker: health, mental, financial and religious areas, and how you grow in the relationship.
- Diary: a dashboard template tracks your feeling and mood. Entries are auto-saved to the vault.
- Daily critique of your own messages.

**Photos:** you upload them by hand in the dashboard, and the dashboard stores them in the vault. Hermes knows only that picture files exist. It never reads them, and image content never goes to the model.

## Hermes scope
- Hermes is the central agent. Everything connects through it: the dashboard, the vault, Honcho's model calls, and cron jobs.
- Hermes is limited to the vault. It has no tools for calendar, email, files outside the vault, web browsing or other accounts.
- The only data it handles is the vault: your diary, her exported chats, photos you add, and the reports made from them.

## Diagram
```mermaid
flowchart TD
    U[You] -->|Export only her chat, text only, then upload in dashboard| DASH
    subgraph MAC[Your Mac, services on localhost]
        DASH[Dashboard, localhost only, login required]
        V[(Obsidian vault, source of truth)]
        O[Obsidian app] <--> V
        H[Hermes agent: dr. Love and Mr. Analytics personas]
        M[Honcho API and deriver, Level 2 memory from vault]
        DB[(Postgres with pgvector, Redis)]
        L[9router on localhost: routes to your provider account]
        E[Embedder: local, 384 dimensions]
        CR[Cron: export reminder, diary reminder, periodic reports]
        H <--> V
        H <--> M
        M <--> DB
        M -->|Memory model calls| H
        H -->|Chat and analysis calls| L
        M -->|Embeddings| E
        CR --> H
        DASH <--> V
        DASH --> H
    end
    DASH -->|Dedupe by hash, then save chat; raw upload kept| V
    DASH -->|Diary entries auto-saved to vault| V
    CR -->|Periodic reports auto-saved to vault| V
    U -->|Diary and photos, entered by hand| DASH
```

The Mac is the only host. The system runs only while the Mac is awake and the services are started. There is no phone access, because Telegram and the tailnet are dropped.

## Components
| Component | Role |
|---|---|
| Dashboard | Runs on the Mac, bound to localhost only. Shows the Mr. Analytics metrics, the periodic reports as an animated landing page, and the date album. Chat exports, diary template and photo upload happen here. Login required |
| Dashboard chat upload | Receives her hand-exported chat (text only). Removes duplicates by hashing each message, then saves to the vault. The raw upload is kept. No topic exclusions. Not written yet |
| Hermes | Agent running natively on the Mac (`backend/local/native`). Calls only the chat model through 9router. Exposes an OpenAI-compatible endpoint on localhost that Honcho uses for its model calls |
| Chat model | 9router on localhost (OpenAI-compatible, `http://127.0.0.1:20128/v1`), routing to the provider account set up in 9router. Currently `Production Key/deepseek-v4-flash`, the only active route in 9router (the Codex route is inactive). Hermes requires at least 64K context. Chat, summaries and memory extraction go through it; see decision 9 |
| Hermes config files | `souls.md` (personality), `agents.md` (rules), `user.md` (your own profile facts). Written down and kept |
| dr. Love persona | Relationship coach. File: `personas/dr_love.md` |
| Mr. Analytics persona | Dashboard analytics. File: `personas/mr_analytics.md` |
| Honcho | Level 2 memory, derived from the vault and rebuildable from it. Runs natively on the Mac with Postgres (pgvector) and Redis, all on localhost. Its background calls (extraction, summaries, dialectic) use a cheap route in 9router (`Production Key/deepseek-v4-flash`), separate from the chat model |
| Embedder | Local all-MiniLM-L6-v2 (384 dimensions) for memory search. Runs on localhost |
| Level 1 memory | Short-term context inside one conversation; forgotten afterward |
| Obsidian vault | The folder `/Users/raihanromzi/Documents/Hermes/hermes-vault` on the Mac, opened in Obsidian with "Open folder as vault" and read by Hermes. A local git repository keeps the history, with no remote. Level 3 memory and the source of truth. It must not sit in a cloud-synced folder such as Dropbox |
| Cron jobs | Export reminder (every two weeks), nightly diary reminder, monthly, quarterly and yearly reports. They run only while the Mac is awake |
| Model provider | An external provider, reached through 9router. Chat lines and memory extraction leave the Mac for that provider. No Anthropic, no Telegram |

## Data flow and storage rules
- Your diary is written by you in the dashboard template. Entries are auto-saved to the vault.
- Her chats are exported by hand from your own WhatsApp on your phone, never from her phone. The export is text only and uploaded in the dashboard. The dashboard deduplicates it by hash and saves it to the vault. The raw upload is kept.
- Photos are uploaded by hand in the dashboard only, and stored in the vault.
- The monthly, quarterly and yearly reports analyze her chats and your diary. Dr. Love and Mr. Analytics write them together. They are auto-saved to the vault and published as an animated landing page.
- The vault is the source of truth. If Honcho and the vault disagree, the vault wins. Honcho can be rebuilt from the vault at any time.
- Chat lines and memory extraction are sent to the provider behind 9router (decision 9). Embeddings and the Postgres and Redis stores stay on the Mac.
- Chat files (raw and normalized) are never committed to the vault's git history. Git ignores `chats/`, and a pre-commit hook refuses them (decision 11), so a deletion leaves nothing in git to rewrite. Any deletion that includes the diary, photos, chats or reports also rewrites the history of that folder (F-47, F-56), as a safety net.
- The vault is one copy on the Mac. There is no second copy and no backup. The owner keeps the data on this Mac and accepts the loss risk (decision 10 in `specs/001-implementation-decisions/decisions.md`).

## Consent and data rules
- She consented to her chats being saved and analyzed, and to the features listed under "About her." That consent was given for analysis that went to a cloud provider. Chat lines now go to the provider behind 9router (decision 9). **Open:** the owner decides whether she needs to agree again, and must confirm which provider account is used.
- She agreed to photos of her being stored and analyzed. No persona analyzes photos, and no image content goes to the model. Her agreement to analysis is unused for now.
- She can read every note that analyzes her chats, and the reports (overview and a mood graph of your mood, from your diary). Dr. Love's coaching stays out of the reports she reads. Her interest metric is viewable the same way: through you, or in the dashboard.
- She reads the reports through you. There is no device for her on the system.
- A reminder every two weeks prompts the export.
- Chats, diaries and reports are kept until she asks for deletion. Nothing is purged automatically.
- She can ask at any time for her chats and their analysis to be deleted. Every deletion request, partial or full, uses the one list below.
- The deletion list, used for every request: the vault copies, raw exports, the export reminder settings (with chats, F-57), Honcho memory (Postgres and Redis), Hermes memory files (`MEMORY.md`, `USER.md`), trash, and Hermes session logs. After a withdrawal, diary days from the stop onward are left out of the statistics (F-57). No encrypted backup exists (decision 10), so none is listed. Provider-side copies are not on this list: chat lines sent through 9router are kept by that provider under its own retention terms, and this system cannot delete them. Disclose this before real chats. Status: Task 8 is done on synthetic data (F-28, F-29, F-30). Stop and delete are on the dashboard. Honcho deletes the whole `hermes` workspace only when `HONCHO_DELETE_ENABLED=1` is set, because her chats are not separable by peer. A write to a deleted Honcho workspace recreates it empty, so Hermes keeps working after a deletion. Vault trash is removed only when a file matches a tombstone. The git-history check fails if any chat path is in history.
- If she says stop, the same deletion list applies in full, and collection about her pauses. No new chat exports are accepted, and the reports and personas stop writing about her. Your diary is not affected.
- Export by hand, text only. No WhatsApp connector (ban risk, and it could reach other people's chats).

## Open points
- **Memory quality.** Partly works. Extraction records the synthetic facts (F-14). With a forced search on the minimal, low, medium and high dialectic levels, the job and food answers pass 12 of 12 runs (F-18). The max level is untested. Question echoes came from a loop in which Honcho's own calls ran through Hermes on port 8642, caused by stale process environment (F-20). They have stopped since the Honcho restart, but the existing echo conclusions are still stored, and only one question was tested. Test more questions before any real export.
- **Provider retention.** Chat lines sent through 9router are held by the provider under its own terms. The owner chose option B (relay terms, `specs/001-implementation-decisions/provider-retention-review.md` section 9) and owns the model choice inside 9router. The privacy and security review still gates real chats (see decision 9).
- **Dedupe step in the dashboard.** Not written yet. It must run on upload, before the chat reaches the vault.
- **Consent.** Recorded 2026-12-07 in the dashboard for text `2026-12-07-en` (F-62, F-63): consent state active. Re-consent is needed only if the text changes or she withdraws.
- **Hermes built-in memory files.** `MEMORY.md` and `USER.md` run alongside Honcho at `~/.hermes/memories/`, outside the vault. Keep them, and they are on the deletion list. Confirm they are still updated before relying on the deletion list.
- **Backups.** Removed by the owner (decision 10). No separate backup is kept. The owner is responsible for keeping the data on this Mac, and the risk of losing it is accepted.
- **Dashboard login.** Built: a username and password login through Better Auth (F-86), and the passkey login on localhost with two passkeys, the second one as recovery (finding F-2). Accounts are created on the Mac with `frontend/scripts/create-dashboard-user.ts`; there is no sign-up in the dashboard. Still to confirm: a real passkey ceremony on the Mac, and recovery with the second passkey.
- **Speed.** Measure response time through 9router with synthetic chats before real data.
- **Provider consent.** She said yes to the whole system on 2026-12-07, including cloud analysis through 9router. The Codex login is the owner's account (see decision 9).

## Security
- Services bind to localhost only. No port is open to the network.
- The dashboard requires a login.
- FileVault on the Mac before the first export.
- Keep secrets out of Git and the vault. The local keys are placeholders.
- Mount only this vault into Hermes.
- No separate backup (decision 10). The vault is kept on this Mac only, with FileVault on. Losing the disk loses the data.
