Server-only code goes here. SvelteKit keeps files in this folder out of client bundles.

- `auth/`: passkey login, setup token, sessions.
- `consent/`: consent states, deletion categories and scope, consent log entries (Task 7), and the consent state store (`store.ts`).
- `deletion/`: stop, collection guard, inventory-driven deletion, tombstones (Task 8, F-27), Honcho workspace delete (`honcho.ts`, F-29), vault trash and git check (`vault.ts`, F-30). The live rehearsal is opt-in (`HONCHO_REHEARSAL=1`). `honcho.ts` deletes the Honcho workspace (off unless `HONCHO_DELETE_ENABLED=1`). Vault-trash is not wired. The dashboard controls call `service.ts`.
