import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The route refuses without a session, before it reads or writes anything. Synthetic only.
let dir: string;
let file: string;
let POST: (event: never) => unknown;

beforeAll(async () => {
	dir = await mkdtemp(path.join(tmpdir(), 'hermes-reminder-route-'));
	file = path.join(dir, 'reminder-settings.json');
	process.env.DASHBOARD_REMINDER_FILE = file; // set before the route module reads its config
	({ POST } = await import('./+server'));
});
afterAll(async () => {
	delete process.env.DASHBOARD_REMINDER_FILE;
	await rm(dir, { recursive: true, force: true });
});

describe('reminder settings route', () => {
	it('refuses a save without a session and writes nothing', async () => {
		let status = 0;
		try {
			await POST({
				cookies: { get: () => undefined },
				request: new Request('http://localhost/api/reminders/settings', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ enabled: true, anchor: '2026-12-01' })
				})
			} as never);
		} catch (e) {
			status = (e as { status: number }).status;
		}
		expect(status).toBe(401);
		expect(existsSync(file)).toBe(false);
	});
});
