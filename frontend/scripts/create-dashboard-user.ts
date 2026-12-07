// Creates the owner's dashboard account on this Mac. There is no sign-up in the dashboard.
// Usage (the password is read from the terminal and is not stored in the shell history):
//   read -s DASHBOARD_PASSWORD && export DASHBOARD_PASSWORD
//   node --experimental-strip-types scripts/create-dashboard-user.ts <username>
// Paths and the origin default to the native stack; override with the same variables as the dashboard.
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createDashboardAuth } from '../src/lib/server/auth/better-config.ts';

const [, , username] = process.argv;
const password = process.env.DASHBOARD_PASSWORD ?? '';
if (!username || !/^[a-z0-9_]{3,32}$/.test(username)) {
	console.error('Usage: create-dashboard-user.ts <username>  (3-32 chars: a-z, 0-9, _)');
	process.exit(2);
}
if (password.length < 12) {
	console.error('DASHBOARD_PASSWORD must be set and at least 12 characters.');
	process.exit(2);
}

const secretFile = join(homedir(), 'hermes-native', 'secrets', 'better-auth-secret');
const dbFile =
	process.env.DASHBOARD_USERS_DB ??
	join(homedir(), 'hermes-native', 'secrets', 'dashboard-users.db');
const baseURL = process.env.DASHBOARD_ORIGIN ?? 'http://localhost:3000';
let secret = process.env.BETTER_AUTH_SECRET;
if (!secret) {
	if (existsSync(secretFile)) secret = readFileSync(secretFile, 'utf8').trim();
	else {
		mkdirSync(join(homedir(), 'hermes-native', 'secrets'), { recursive: true });
		secret = randomBytes(48).toString('base64url');
		writeFileSync(secretFile, secret + '\n', { mode: 0o600 });
	}
}

const auth = createDashboardAuth({ dbFile, secret, baseURL });
const ctx = await auth.$context;
await ctx.runMigrations();
// Better Auth needs an email; this local address is never sent mail.
await auth.api.signUpEmail({
	body: { email: `${username}@hermes.localhost`, password, name: username, username }
});
console.log(`created dashboard account: ${username}`);
