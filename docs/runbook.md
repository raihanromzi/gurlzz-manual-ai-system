# Runbook: launch, stop, update, recovery, deletion and restore (Task 20)

Status: **draft, partly verified** (2026-12-07). Every command below comes from the scripts in this
repo. Sections marked *Not verified* have not been run end to end. Everything runs on the Mac, on
localhost. Nothing here sends data off the Mac except chat lines through 9router (decision 9).

## 1. Start and stop the stack

Prerequisites and one-time setup: `backend/local/native/README.md`.

```bash
./backend/local/native/start.sh   # Postgres 5432, Redis 6379, embedder 8080, Honcho 8000, Hermes 8642
./backend/local/native/stop.sh    # stops Hermes, deriver, Honcho, embedder, then Postgres and Redis
```

`start.sh` starts Hermes first, because Honcho checks its model route at startup. Logs are in
`~/hermes-native/logs/`. `stop.sh` keeps the Postgres data folder.

**Dashboard** (not started by the scripts above, so start it by hand). Bind to localhost only:

```bash
cd frontend && npm ci && npm run build
BODY_SIZE_LIMIT=11M HOST=127.0.0.1 PORT=3000 DASHBOARD_ORIGIN=http://localhost:3000 node build/index.js
```

`BODY_SIZE_LIMIT=11M` is needed for photo uploads. Without it the adapter refuses uploads above
512 KB before the handler runs. Chat import needs 5 MB, which 11M also covers. Honcho deletion stays
off unless `HONCHO_DELETE_ENABLED=1` is set on the same command. Do not set it without the owner's
decision (see `specs/001-implementation-decisions/real-data-gate.md`, row 6).

The same start, with the build, is in `backend/local/native/dashboard.sh start` (stop with `stop`). It was tested on 2026-12-07.

## 2. Check what is listening

Run this after any start, and after any change to `env.sh`:

```bash
lsof -nP -iTCP -sTCP:LISTEN | awk 'NR>1{print $1, $9}' | sort -u
```

Checked 2026-12-07. The Hermes stack is on `127.0.0.1` for every port, as intended. Findings that the
owner needs to decide:

- **Unused local model server** was found on `127.0.0.1:11434`, which decisions 7 and 9 remove. It
  was stopped on 2026-12-07 and its usage removed (F-38). Check the list again after any restart.
- **Dropbox** runs, but the vault is at `~/Documents/Hermes/hermes-vault`, outside the Dropbox folder
  (`~/Library/CloudStorage/Dropbox`). Re-check if the vault moves.
- **Listeners on all interfaces (`*`)** are macOS and other apps (ControlCenter, rapportd,
  DropboxFileProvider). None is a Hermes service. Hermes services must stay on `127.0.0.1`.

## 3. Update

```bash
git pull --ff-only origin main
cd frontend && npm ci && npm run verify          # lint, type check, tests, build
cd .. && ./backend/local/native/stop.sh && ./backend/local/native/start.sh
```

Stop the dashboard, rebuild it, and start it again with the command in section 1. If `npm run verify`
fails, do not restart. Report it and fix the failing check first.

## 4. Failure recovery

| Symptom | Cause (from the findings) | Action |
|---|---|---|
| Hermes stops answering; 9router returns HTTP 429 | Deriver workers exhaust the provider quota (F-13) | Stop the deriver. Set `DERIVER_WORKERS` lower in `env.sh`, then start again |
| Question echoes, or a loop of Honcho calls through port 8642 | A stale process environment (F-20) | Stop, then check the live environment with `ps -Eww -p <pid>` for every Honcho process before starting |
| 9router not on localhost | Bound to all interfaces (F-20) | `lsof -nP -iTCP:20128 -sTCP:LISTEN` must show `127.0.0.1:20128`. Restart 9router with `-H 127.0.0.1` |
| Honcho fails at startup | Hermes is not answering yet | Start Hermes first (`start.sh` does this), then Honcho |
| Dashboard refuses an upload above 512 KB | `BODY_SIZE_LIMIT` not set (F-31, F-33) | Restart the dashboard with `BODY_SIZE_LIMIT=11M` |
| A deleted Honcho workspace comes back empty after a write | Writing recreates it (F-30) | Expected. Run the deletion again if the owner asked for it |

*Not verified:* a full crash of Postgres while the deriver is running, and recovery from it.

## 5. Deletion

Dashboard: **Her data**. Full or partial deletion uses the one list in `docs/architecture.md`
(vault copies, raw exports, Honcho memory, Hermes memory files, trash, Hermes session logs). Stop
pauses collection. Honcho is deleted only when `HONCHO_DELETE_ENABLED=1` is set.

Limits, stated in the consent wording and the gate:
- Photos are not in the deletion list yet (owner decision, F-33).
- Copies held by the model provider cannot be deleted by this system.
- Echo conclusions in Honcho are a separate owner decision (F-20).

Any deletion that includes the diary, photos, chats or reports rewrites the vault's git history for that
folder (F-47, F-56): it removes those paths from every commit and drops the old objects, on a mirror clone, then moves the rewritten branches
back. The vault's working tree is not changed. Check after a deletion:
`git -C ~/Documents/Hermes/hermes-vault log --all --oneline -S '<a known phrase>'` must print nothing.
A vault with a git remote is refused (`REMOTE_PRESENT`): the remote would keep the old history.
The diary folder is a deletion category too (F-48) and is in the rewrite. Photos are a category too (F-49). Not covered yet: Time Machine backups, which keep
old copies until they expire (owner item).

## 6. Restore

There is **no backup** (decision 10). The owner accepts the loss risk.

- **Diary and reports:** the vault's own git history restores them. Run
  `git -C ~/Documents/Hermes/hermes-vault log -- diary` to find a version, then
  `git -C ~/Documents/Hermes/hermes-vault show <commit>:diary/<date>.md`. Copy it back by hand.
  Before copying anything back, check it against the tombstones: `frontend/src/lib/server/deletion/restore.ts`
  (`assertRestorable`) refuses any file whose bytes match something deleted before. It reports paths only, never content (F-78).
- **Chats:** not restorable, on purpose. Chat files are kept out of git history (decision 11). A
  deleted export is refused on re-import by its hash (tombstone), so restoring a deleted chat is
  blocked by design. Re-uploading a chat that was not deleted works, and duplicates are skipped.
- **Photos:** photos are not in git. They are not restorable from this system.

*Not verified:* a restore on a second machine, and Time Machine coverage (open in the real-data gate,
row 13).

> **Rehearsal (F-46, synthetic, temp vault):** restoring a deleted diary day from git history works (`git show <rev>:diary/<day>.md`). Since F-47 and F-56, a delete that includes a folder rewrites that folder's history. Since F-48 the diary history is rewritten as well, so a deleted diary day cannot be restored from git either.

## 7. Other checks

- Frontend-only packages: install with `OPENUI_TELEMETRY_DISABLED=1` if any OpenUI package is ever added (its install sends PostHog telemetry by default, F-46).

- Egress: Hermes stack traffic should go only to 127.0.0.1 and, for chat lines, to 9router's provider.
  The egress check from section 2 lists listeners only; a live connection check is *not verified*.
- Dashboard login: create the owner account once on this Mac (the password is typed, not stored):
  `cd frontend && read -s DASHBOARD_PASSWORD && export DASHBOARD_PASSWORD && node --experimental-strip-types scripts/create-dashboard-user.ts <username>`. The password is at least 12 characters. Accounts are stored in `~/hermes-native/secrets/dashboard-users.db`, outside the repo and the vault. Passkeys still work next to the password.
- Synthetic tests: `cd frontend && npm run verify`. Personas: `python3 -m unittest` in
  `backend/local/personas/`.
- Persona jobs, one run (synthetic vault only; the runner refuses a path named `hermes-vault`):
  `python3 run_live.py --vault DIR --env-file ~/hermes-native/secrets/ninerouter.env --day YYYY-MM-DD --month YYYY-MM --her NAME --owner NAME --consent active --report monthly:YYYY-MM`. Reports are written once per period, so build a period after it closes. Live Honcho rehearsal (throwaway workspace only):
  `HONCHO_REHEARSAL=1 npx vitest run src/lib/server/deletion/rehearsal.live.test.ts`.
