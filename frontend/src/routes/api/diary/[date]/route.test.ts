import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sessions } from '../../../../lib/server/auth/sessions';
import { GET, PUT } from './+server';

// Calls the real handlers. A temp vault is used through HERMES_VAULT_DIR; synthetic text only.
let vault: string;
let token: string;
const cookies = (value?: string) => ({ get: () => value }) as never;

beforeAll(async () => {
	vault = await mkdtemp(path.join(tmpdir(), 'hermes-diary-route-'));
	process.env.HERMES_VAULT_DIR = vault;
	token = sessions.createSession();
});
afterAll(async () => {
	delete process.env.HERMES_VAULT_DIR;
	await rm(vault, { recursive: true, force: true });
});

async function status(fn: () => unknown | Promise<unknown>): Promise<number | 'ok'> {
	try {
		await fn();
		return 'ok';
	} catch (e) {
		return (e as { status: number }).status;
	}
}

const put = (date: string, payload: unknown, value = token) =>
	PUT({
		params: { date },
		cookies: cookies(value),
		request: new Request('http://localhost/api/diary/x', {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(payload)
		})
	} as never);

describe('diary routes', () => {
	it('refuses reads and writes without a session', async () => {
		expect(
			await status(() => GET({ params: { date: '2026-12-07' }, cookies: cookies() } as never))
		).toBe(401);
		expect(
			await status(() => put('2026-12-07', { mood: 3, feelings: [], body: 'x', version: '' }, ''))
		).toBe(401);
	});

	it('saves with a session and reads the same text back', async () => {
		const res = await put('2026-12-07', {
			mood: 4,
			feelings: ['calm'],
			body: 'SYNTHETIC-ROUTE',
			version: ''
		});
		expect(res.status).toBe(200);
		const saved = await res.json();
		const read = await GET({ params: { date: '2026-12-07' }, cookies: cookies(token) } as never);
		expect(await read.json()).toMatchObject({
			body: 'SYNTHETIC-ROUTE',
			mood: 4,
			version: saved.version
		});
	});

	it('returns 409 for a stale version and keeps the stored text', async () => {
		const code = await status(() =>
			put('2026-12-07', { mood: 1, feelings: [], body: 'SYNTHETIC-STALE', version: '' })
		);
		expect(code).toBe(409);
		const read = await GET({ params: { date: '2026-12-07' }, cookies: cookies(token) } as never);
		expect((await read.json()).body).toBe('SYNTHETIC-ROUTE');
	});

	it('returns 400 for a bad date and bad input', async () => {
		expect(
			await status(() => GET({ params: { date: '../x' }, cookies: cookies(token) } as never))
		).toBe(400);
		expect(
			await status(() => put('2026-12-07', { mood: 9, feelings: [], body: 'x', version: 'v' }))
		).toBe(400);
	});
});
