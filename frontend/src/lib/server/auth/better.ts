// The running dashboard's Better Auth instance. Settings come from config.ts.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname } from 'node:path';
import { createDashboardAuth } from './better-config';
import { ORIGIN, BETTER_AUTH_SECRET_FILE, DASHBOARD_USERS_DB } from './config';

/** The signing secret is created once, with mode 0600, outside the repo and the vault. */
export function loadOrCreateSecret(file: string, fromEnv: string | undefined): string {
	if (fromEnv) return fromEnv;
	if (existsSync(file)) return readFileSync(file, 'utf8').trim();
	mkdirSync(dirname(file), { recursive: true });
	const secret = randomBytes(48).toString('base64url');
	writeFileSync(file, secret + '\n', { mode: 0o600 });
	return secret;
}

export const dashboardAuth = createDashboardAuth({
	dbFile: DASHBOARD_USERS_DB,
	secret: loadOrCreateSecret(BETTER_AUTH_SECRET_FILE, process.env.BETTER_AUTH_SECRET),
	baseURL: ORIGIN
});

/** Creates Better Auth's tables on first use. Requests wait for this once. */
export const ready: Promise<void> = (async () => {
	const ctx = await dashboardAuth.$context;
	await ctx.runMigrations();
})();
