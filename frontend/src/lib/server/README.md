Server-only code goes here. SvelteKit keeps files in this folder out of client bundles.

- `auth/`: passkey login, setup token, sessions.
- `consent/`: consent states, deletion categories and scope, consent log entries (Task 7), and the consent state store (`store.ts`).
- `deletion/`: stop, collection guard, inventory-driven deletion, tombstones (Task 8, F-27), Honcho workspace delete (`honcho.ts`, F-29), vault trash and git check (`vault.ts`, F-30). The live rehearsal is opt-in (`HONCHO_REHEARSAL=1`). `honcho.ts` deletes the Honcho workspace (off unless `HONCHO_DELETE_ENABLED=1`). Vault trash is in the deletion inventory (F-30). The dashboard controls call `service.ts`.
- `chats/`: text-only WhatsApp export parser and import (Task 9, F-31). Needs active consent; raw kept under `vault/chats/raw/`, messages under `vault/chats/normalized/`, dedupe index outside the vault.
- `diary/`: one file per day in `vault/diary/` with a version check on save (Task 11, F-32).
- `photos/`: JPEG and PNG sanitizer that strips metadata (Task 12, F-33), and the photo store and album index under `vault/photos/`. Needs active consent. Not in the deletion categories yet (owner decision).
