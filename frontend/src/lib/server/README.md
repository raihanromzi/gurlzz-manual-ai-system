Server-only code goes here. SvelteKit keeps files in this folder out of client bundles.

- `auth/`: passkey login, setup token, sessions.
- `consent/`: consent states, deletion categories and scope, consent log entries (Task 7).
- `deletion/`: stop, collection guard, inventory-driven deletion, tombstones (Task 8, F-27). Honcho and Hermes adapters are not wired yet.
