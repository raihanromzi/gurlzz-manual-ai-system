import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sessions } from '../../../lib/server/auth/sessions';

// Calls the real handlers with a temp vault and consent file (set before the modules load).
// Synthetic image bytes only.
let root: string;
let token: string;
let list: typeof import('./+server');
let one: typeof import('./[id]/+server');
let consentStore: typeof import('../../../lib/server/consent/store');

const SECRET = 'SYNTHETIC-PLACE-SECRET';
const jpeg = () =>
	Buffer.concat([
		Buffer.from([0xff, 0xd8]),
		Buffer.from([0xff, 0xe1, 0, SECRET.length + 8]),
		Buffer.from(`Exif\0\0${SECRET}`, 'latin1'),
		Buffer.from([0xff, 0xc0, 0x00, 0x08, 0x08, 0x00, 0x10, 0x00, 0x10, 0x01]),
		Buffer.from([0xff, 0xda, 0x00, 0x02]),
		Buffer.from('SYNTHETIC-PIXELS'),
		Buffer.from([0xff, 0xd9])
	]);

const cookies = (value?: string) => ({ get: () => value }) as never;

beforeAll(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'hermes-photo-route-'));
	process.env.HERMES_VAULT_DIR = path.join(root, 'vault');
	process.env.DASHBOARD_CONSENT_FILE = path.join(root, 'consent.json');
	list = await import('./+server');
	one = await import('./[id]/+server');
	consentStore = await import('../../../lib/server/consent/store');
	consentStore.applyConsentEvent(
		process.env.DASHBOARD_CONSENT_FILE,
		{ type: 'agree', version: 'v1' },
		new Date()
	);
	token = sessions.createSession();
});
afterAll(async () => {
	delete process.env.HERMES_VAULT_DIR;
	delete process.env.DASHBOARD_CONSENT_FILE;
	await rm(root, { recursive: true, force: true });
});

async function status(fn: () => unknown | Promise<unknown>): Promise<number | 'ok'> {
	try {
		await fn();
		return 'ok';
	} catch (e) {
		return (e as { status: number }).status;
	}
}

function upload(file: Blob | string, fields: Record<string, string>, value = token) {
	const form = new FormData();
	if (typeof file === 'string') form.append('photo', file);
	else form.append('photo', file, 'upload.bin');
	for (const [k, v] of Object.entries(fields)) form.append(k, v);
	return list.POST({
		cookies: cookies(value),
		request: new Request('http://localhost/api/photos', { method: 'POST', body: form })
	} as never);
}

const fields = { date: '2026-12-06', location: 'SYNTHETIC-CAFE', caption: 'SYNTHETIC-CAPTION' };

describe('photo routes', () => {
	it('refuses every photo call without a session', async () => {
		expect(await status(() => list.GET({ cookies: cookies() } as never))).toBe(401);
		expect(await status(() => upload(new Blob([jpeg()]), fields, ''))).toBe(401);
		expect(
			await status(() => one.GET({ params: { id: 'a'.repeat(64) }, cookies: cookies() } as never))
		).toBe(401);
	});

	it('stores a photo with a session and serves it back without location data', async () => {
		const res = await upload(new Blob([jpeg()], { type: 'image/jpeg' }), fields);
		expect(res.status).toBe(201);
		const meta = await res.json();
		expect(meta).toMatchObject({ type: 'jpeg', date: '2026-12-06', location: 'SYNTHETIC-CAFE' });

		const album = await list.GET({ cookies: cookies(token) } as never);
		expect((await album.json()).map((p: { id: string }) => p.id)).toEqual([meta.id]);

		const img = await one.GET({ params: { id: meta.id }, cookies: cookies(token) } as never);
		expect(img.headers.get('content-type')).toBe('image/jpeg');
		expect(img.headers.get('cache-control')).toBe('private, no-store');
		const bytes = Buffer.from(await img.arrayBuffer());
		expect(bytes.includes(Buffer.from(SECRET, 'latin1'))).toBe(false);
	});

	it('rejects a file that is not a JPEG or PNG, and a bad date', async () => {
		expect(await status(() => upload(new Blob(['<svg/>']), fields))).toBe(400);
		expect(await status(() => upload(new Blob([jpeg()]), { ...fields, date: '2026-02-30' }))).toBe(
			400
		);
	});

	it('returns 404 for a bad id and for an id with no file', async () => {
		expect(
			await status(() => one.GET({ params: { id: '../etc' }, cookies: cookies(token) } as never))
		).toBe(404);
		expect(
			await status(() =>
				one.GET({ params: { id: 'b'.repeat(64) }, cookies: cookies(token) } as never)
			)
		).toBe(404);
	});

	it('refuses to store while consent is stopped', async () => {
		consentStore.applyConsentEvent(
			process.env.DASHBOARD_CONSENT_FILE as string,
			{ type: 'stop' },
			new Date()
		);
		expect(await status(() => upload(new Blob([jpeg()]), fields))).toBe(409);
	});
});
