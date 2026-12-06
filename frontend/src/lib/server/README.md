Server-only code goes here. SvelteKit keeps files in this folder out of client bundles.

- `auth/`: passkey login, setup token, sessions.
- `consent/`: consent states, deletion categories and scope, consent log entries (Task 7), and the consent state store (`store.ts`).
- `deletion/`: stop, collection guard, inventory-driven deletion, tombstones (Task 8, F-27). Honcho and vault-trash copies are not wired and report `not_reached`. The dashboard controls call `service.ts`.
