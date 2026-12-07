// Dashboard login settings. Override with environment variables for a different port or path.
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

/** WebAuthn relying-party id: the host name only. Localhost counts as a secure origin. */
export const RP_ID = process.env.DASHBOARD_RP_ID ?? 'localhost';
/** Exact origin the browser must report; must match the port the dashboard is served on. */
export const ORIGIN = process.env.DASHBOARD_ORIGIN ?? 'http://localhost:5173';
export const RP_NAME = 'Hermes dashboard';
/** Passkey store, kept outside the repo and the vault. */
export const AUTH_FILE =
	process.env.DASHBOARD_AUTH_FILE ??
	join(homedir(), 'hermes-native', 'secrets', 'dashboard-auth.json');
export const SETUP_TOKEN_FILE = join(dirname(AUTH_FILE), 'dashboard-setup-token');
export const SESSION_COOKIE = 'hermes_session';
/** Username and password accounts (Better Auth). Kept outside the repo and the vault. */
export const DASHBOARD_USERS_DB =
	process.env.DASHBOARD_USERS_DB ??
	join(homedir(), 'hermes-native', 'secrets', 'dashboard-users.db');
export const BETTER_AUTH_SECRET_FILE = join(
	homedir(),
	'hermes-native',
	'secrets',
	'better-auth-secret'
);
