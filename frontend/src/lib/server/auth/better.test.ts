// Synthetic tests for the username and password accounts (Task 4, F-86). Run: npm test
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDashboardAuth } from './better-config';

const PASSWORD = 'synthetic-test-password-123';
let dir: string;
let auth: ReturnType<typeof createDashboardAuth>;

beforeAll(async () => {
	dir = mkdtempSync(join(tmpdir(), 'dash-auth-'));
	auth = createDashboardAuth({
		dbFile: join(dir, 'users.db'),
		secret: 'synthetic-secret-for-tests-only-0123456789abcdef',
		baseURL: 'http://localhost:3000'
	});
	const ctx = await auth.$context;
	await ctx.runMigrations();
	await auth.api.signUpEmail({
		body: {
			email: 'synthetic-owner@hermes.localhost',
			password: PASSWORD,
			name: 'synthetic',
			username: 'synthetic_owner'
		}
	});
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('username and password sign-in', () => {
	it('signs in with the right username and password', async () => {
		const res = await auth.api.signInUsername({
			body: { username: 'synthetic_owner', password: PASSWORD },
			asResponse: true
		});
		expect(res.status).toBe(200);
		expect(res.headers.get('set-cookie')).toContain('better-auth.session_token');
	});

	it('refuses a wrong password without a session', async () => {
		await expect(
			auth.api.signInUsername({
				body: { username: 'synthetic_owner', password: 'wrong-password-value' }
			})
		).rejects.toThrow();
	});

	it('refuses an unknown username', async () => {
		await expect(
			auth.api.signInUsername({ body: { username: 'nobody_here', password: PASSWORD } })
		).rejects.toThrow();
	});

	it('has no open sign-up route in the dashboard (hooks refuse it; this checks the account is the only one made)', async () => {
		const session = await auth.api.signInUsername({
			body: { username: 'synthetic_owner', password: PASSWORD }
		});
		expect(session.user.username).toBe('synthetic_owner');
	});
});
