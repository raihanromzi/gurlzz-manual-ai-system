// Username and password accounts for the dashboard, through Better Auth (Task 4, F-86).
// This file imports only packages, so the account script can run it without the SvelteKit build.
// Accounts are created by the owner on this Mac (scripts/create-dashboard-user.ts); there is no
// public sign-up. Passwords are hashed by Better Auth; the database file is outside the repo.
import Database from 'better-sqlite3';
import { betterAuth } from 'better-auth';
import { username } from 'better-auth/plugins';

export const SESSION_TTL_SECONDS = 12 * 60 * 60;

export interface DashboardAuthOptions {
	dbFile: string;
	secret: string;
	baseURL: string;
}

export function createDashboardAuth({ dbFile, secret, baseURL }: DashboardAuthOptions) {
	return betterAuth({
		database: new Database(dbFile),
		secret,
		baseURL,
		basePath: '/api/better-auth',
		trustedOrigins: [baseURL],
		emailAndPassword: { enabled: true },
		plugins: [username()],
		session: { expiresIn: SESSION_TTL_SECONDS }
	});
}
