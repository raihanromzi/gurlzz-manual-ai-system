import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { POST } from './+server';

// The route refuses without a session, before it reads or writes anything. Synthetic only.
let dir: string;
beforeAll(async () => {
	dir = await mkdtemp(path.join(tmpdir(), 'hermes-reminder-route-'));
	process.env.DASHBOARD_REMINDER_FILE = path.join(dir, 'reminder-settings.json');
});
afterAll(async () => {
	delete process.env.DASHBOARD_REMINDER_FILE;
	await rm(dir, { recursive: true, force: true });
});

describe('reminder settings route', () => {
	it('refuses a save without a session and writes nothing', async () => {
		const res = await POST({
			cookies: { get: () => undefined },
			request: new Request('http://localhost/api/reminders/settings', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ enabled: true, anchor: '2026-12-01' })
			})
		} as never).catch((e: { status: number }) => e);
		expect((res as { status: number }).status).toBe(401);
		const { existsSync } = await import('node:fs');
		expect(existsSync(process.env.DASHBOARD_REMINDER_FILE as string)).toBe(false);
	});
});
