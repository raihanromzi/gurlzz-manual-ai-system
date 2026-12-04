# Hermes Agent Architecture (VPS + Tailscale)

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
- Diary: a dashboard template tracks your feeling and mood. Entries are auto-saved to the vault. A nightly reminder is sent on Telegram.
- Daily critique of your own messages.

**Photos:** you upload them by hand in the dashboard, and the dashboard stores them in the vault. Hermes knows only that picture files exist. It never reads them or sends image content to Anthropic. Photos are never sent through Telegram, and nothing uploads photos automatically.

## Hermes scope
- Hermes is the central agent. Everything connects through it: Telegram, the vault, Honcho's model calls, cron jobs and the Anthropic API.
- Hermes is limited to the vault. It has no tools for calendar, email, files outside the vault, web browsing or other accounts.
- The only data it handles is the vault: your diary, her exported chats, photos you add, and the reports made from them.

## Diagram
```mermaid
flowchart TD
    U[You] -->|Export only her chat, without media, then upload in dashboard| DASH
    subgraph PC[Your Mac]
        V2[(Vault copy)]
        O[Obsidian app] <--> V2
    end
    V2 <-->|Syncthing over Tailscale| V1
    subgraph VPS[Rented VPS]
        V1[(Vault folder, source of truth)]
        subgraph D[Docker]
            H[Hermes: dr. Love and Mr. Analytics personas]
            M[Honcho API and deriver, Lv2, derived from vault]
            DB[(Postgres with pgvector, Redis)]
            CR[Cron: export reminder, diary reminder, periodic reports]
            DASH[Dashboard, Mr. Analytics]
        end
        H <--> V1
        H <--> M
        M <--> DB
        CR --> H
        DASH <--> V1
    end
    U <-->|Commands, summaries, nightly diary reminder| T[Telegram bot]
    T <--> H
    H -->|Selected lines only| AI[Anthropic API]
    M -->|Memory model calls via Hermes endpoint| H
    DASH -->|Diary entries auto-saved to vault| V1
    CR -->|Periodic reports auto-saved to vault| V1
    DASH -->|Dedupe by hash, then save chat; raw upload kept| V1
    U -->|Diary and photos, entered by hand| DASH
```

## Components
| Component | Role |
|---|---|
| Dashboard chat upload | Receives her hand-exported chat (text only). Removes duplicates by hashing each message, then saves to the VPS vault. The raw upload is kept. No topic exclusions. Not written yet |
| Hermes | Agent running in Docker on the VPS. The only component that calls Anthropic. Also exposes an OpenAI-compatible endpoint that Honcho uses for its model calls |
| Hermes config files | `souls.md` (personality), `agents.md` (rules), `user.md` (your own profile facts). Written down and kept |
| dr. Love persona | Relationship coach. File: `personas/dr_love.md` |
| Mr. Analytics persona | Dashboard analytics. File: `personas/mr_analytics.md` |
| Dashboard | Shows the Mr. Analytics metrics, the periodic reports (monthly, quarterly, yearly) as an animated landing page, and the date album. Chat exports, diary template and photo upload happen here, never through Telegram. Read-only views of the vault, except the diary template and photo upload. Login required in addition to Tailscale. Hosted on the VPS |
| Honcho | Level 2 memory, derived from the vault and rebuildable from it. Self-hosted in Docker with Postgres (pgvector) and Redis |
| Level 1 memory | Short-term context inside one conversation; forgotten afterward |
| Obsidian vault | A folder of Markdown files, opened by Obsidian on your Mac and read by Hermes on the VPS. Level 3 memory and the source of truth, synced by Syncthing |
| Tailscale | Private network between your Mac and VPS. Only your devices are on it. She does not get a device |
| Telegram bot | Private chat, operated only by you. No group chats. Carries the nightly diary reminder. Keeps its chat history; no raw chats pasted |
| Cron jobs | Export reminder (every two weeks), nightly diary reminder, monthly, quarterly and yearly reports |
| AI provider | Anthropic API (Claude). Receives only the lines Hermes selects for each task |

## Data flow and storage rules
- Your diary is written by you in the dashboard template. Entries are auto-saved to the vault.
- Her chats are exported by hand from your own WhatsApp on your phone, never from her phone. The export is text only and uploaded in the dashboard. The dashboard deduplicates it by hash and saves it to the VPS vault. The raw upload is kept on the VPS. Syncthing then copies the chat to your Mac vault.
- Photos are uploaded by hand in the dashboard only, never through Telegram, and stored in the vault.
- The monthly, quarterly and yearly reports analyze her chats and your diary. Dr. Love and Mr. Analytics write them together. They are auto-saved to the vault and published as an animated landing page.
- The vault is the source of truth. If Honcho and the vault disagree, the vault wins. Honcho can be rebuilt from the vault at any time.
- The bot keeps its chat history. The vault is the main record.
- Hermes sends Anthropic only the lines it needs for each task, never whole chats by default.
- Vault sync: Syncthing keeps the Mac vault and the VPS vault in step, two-way and continuously. Syncthing versioning is on at both ends, so a deleted or overwritten file can be recovered.
- Syncthing is not a backup. Encrypted backups are kept on the VPS and on your Mac.

## Consent and data rules
- She consented to her chats being saved and analyzed, and to the features listed under "About her." She knows her chats are stored on a rented VPS and sent to Anthropic for analysis, and she agrees. She has consented to no topic exclusions.
- She agreed to photos of her being stored and analyzed. No persona analyzes photos, and no image content goes to Anthropic. Her agreement to analysis is unused for now.
- She can read every note that analyzes her chats, and the reports (overview and a mood graph of your mood, from your diary). Dr. Love's coaching stays out of the reports she reads. Her interest metric is viewable the same way: through you, or in the dashboard.
- She reads the reports through you. She has no device on your tailnet.
- A reminder every two weeks prompts the export.
- Chats, diaries and reports are kept until she asks for deletion. Nothing is purged automatically.
- She can ask at any time for her chats and their analysis to be deleted. Every deletion request, partial or full, uses the one list below. Before the first export, tell her that copies held by Anthropic or Telegram can't be reached by deletion.
- The deletion list, used for every request: both vault copies, raw exports, Honcho memory, Hermes memory files (`MEMORY.md`, `USER.md`), Syncthing versions, trash, backups, VPS snapshots and Hermes session logs. Telegram history and provider copies are not on this list. Telegram keeps its history, and Anthropic keeps data under its own terms.
- If she says stop, the same deletion list applies in full, and collection about her pauses. No new chat exports are accepted, and the reports and personas stop writing about her. Your diary is not affected.
- Export by hand, text only. No WhatsApp connector (ban risk, and it could reach other people's chats).

## Open points
- **Honcho setup.** The official Hermes Honcho plugin can point at a self-hosted server through `baseUrl` in `honcho.json`, or the `HONCHO_BASE_URL` environment variable. A local server without auth needs no API key ([honcho.dev integration](https://honcho.dev/docs/v3/guides/integrations/hermes), [Hermes Honcho docs](https://hermes-agent.nousresearch.com/docs/user-guide/features/honcho)). Verify the config key and the auth setting on your own install before relying on it. Do not use the community `hermes-honcho-plugin`, which is a third-party Desktop pane.
- **Honcho's model calls.** Decided: Honcho's model calls go through Hermes's OpenAI-compatible endpoint, so Hermes stays the only caller of Anthropic. Unverified: the pages don't say which LLM Honcho's deriver uses, or whether the endpoint works with it. Verify before relying on it.
- **Full network list.** The pages don't list every host the official plugin contacts, including its OAuth host. Confirm nothing leaves the VPS except to the configured Honcho server and Anthropic.
- **Hermes built-in memory files.** `MEMORY.md` and `USER.md` run alongside Honcho at `~/.hermes/memories/`, outside the vault. Decided: keep them, and they are on the deletion list. Honcho uploads them once, and the pages don't say whether they're still updated. Verify that before relying on the deletion list.
- **Config path.** The pages disagree on where the global `honcho.json` lives. Check on your install.
- **Provider terms.** Anthropic's API docs say data is not used for training without permission, with 30-day standard retention and zero-data-retention on request ([API and data retention](https://platform.claude.com/docs/en/build-with-claude/api-and-data-retention), [commercial terms](https://www.anthropic.com/legal/commercial-terms)). One Anthropic policy page says prompts that may violate their Acceptable Use Policy can be kept for 90 days ([source](https://www.anthropic.com/uk-government-internal-ai-safety-policy-response/data-input-controls-and-audit)). Verify before the first export.
- **Dedupe step in the dashboard.** Not written yet. It must run on upload, before the chat reaches the vault.

## Security
- SSH keys only; no password or root login.
- No public ports for Hermes, Honcho, vault, Syncthing GUI or the report pages.
- Dashboard requires a login in addition to Tailscale.
- Syncthing: global discovery, relaying and NAT traversal off.
- Mount only this vault into the Hermes container.
- Keep secrets out of Git and the vault.
- FileVault on the Mac before the first export.
- Keep a separate encrypted backup; sync is not a backup.
