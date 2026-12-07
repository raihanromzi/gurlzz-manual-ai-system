// Task 14 live run against local Honcho. Opt-in: runs only with HONCHO_REBUILD=1.
// Uses a temp vault of synthetic chats and a throwaway workspace named rebuild-<time>. The real
// vault and the real `hermes` workspace are never read or written. The workspace is deleted at the end.
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { deleteHonchoWorkspace } from '../deletion/honcho';
import { rebuildFromVault } from './rebuild';

const HONCHO = 'http://127.0.0.1:8000/v3';
const REAL = 'hermes';
const A = 'a'.repeat(64);
const B = 'b'.repeat(64);

async function api(method: string, p: string, body?: unknown) {
	const res = await fetch(`${HONCHO}${p}`, {
		method,
		headers: { 'content-type': 'application/json' },
		body: body === undefined ? undefined : JSON.stringify(body)
	});
	const text = await res.text();
	return { status: res.status, json: text ? JSON.parse(text) : null };
}
async function workspaceIds(): Promise<string[]> {
	const { json } = await api('POST', '/workspaces/list?size=100', {});
	return (json.items as { id: string }[]).map((i) => i.id);
}
async function sessionTotal(ws: string): Promise<number> {
	const { json } = await api('POST', `/workspaces/${ws}/sessions/list?size=1`, {});
	return json.total as number;
}
async function messageTotal(ws: string, session: string): Promise<number> {
	const { json } = await api('POST', `/workspaces/${ws}/sessions/${session}/messages/list`, {});
	return json.total as number;
}

describe.skipIf(process.env.HONCHO_REBUILD !== '1')('Task 14 rebuild on live Honcho', () => {
	it('rebuilds synthetic chats into a throwaway workspace and leaves deleted chats out', async () => {
		const ws = `rebuild-${Date.now()}`;
		expect(ws).not.toBe(REAL);
		const root = await mkdtemp(path.join(tmpdir(), 'hermes-rebuild-live-'));
		try {
			const vault = path.join(root, 'vault');
			const dir = path.join(vault, 'chats', 'normalized');
			await mkdir(dir, { recursive: true });
			const line = (id: string, sender: string, text: string) =>
				JSON.stringify({ id, at: '2026-12-01', sender, text, media: false }) + '\n';
			await writeFile(
				path.join(dir, `${A}.jsonl`),
				line('m1', 'SYNTHETIC-ANA', 'SYNTHETIC-LIVE-HELLO') +
					line('m2', 'SYNTHETIC-BEN', 'SYNTHETIC-LIVE-REPLY')
			);
			await writeFile(
				path.join(dir, `${B}.jsonl`),
				line('m3', 'SYNTHETIC-ANA', 'SYNTHETIC-LIVE-DELETED')
			);
			const tombstones = path.join(root, 'tombstones.json');
			await writeFile(tombstones, JSON.stringify({ hashes: [B] }));

			const realBefore = await sessionTotal(REAL);
			const first = await rebuildFromVault({
				baseUrl: HONCHO,
				workspace: ws,
				vaultDir: vault,
				tombstoneFile: tombstones
			});
			expect(first).toMatchObject({
				uploads: 1,
				skippedDeleted: 1,
				sessions: 1,
				sessionsAlreadyPresent: 0,
				messages: 2
			});
			const session = `upload-${A.slice(0, 16)}`;
			expect(await sessionTotal(ws)).toBe(1);
			expect(await messageTotal(ws, session)).toBe(2);
			expect(await sessionTotal(REAL)).toBe(realBefore);

			// A second run finds the session and must not write its messages again.
			const second = await rebuildFromVault({
				baseUrl: HONCHO,
				workspace: ws,
				vaultDir: vault,
				tombstoneFile: tombstones
			});
			expect(second).toMatchObject({ sessions: 0, sessionsAlreadyPresent: 1, messages: 0 });
			expect(await messageTotal(ws, session)).toBe(2);

			// The tombstoned upload never reached Honcho.
			expect(await messageTotal(ws, `upload-${B.slice(0, 16)}`)).toBe(0);
		} finally {
			if ((await workspaceIds()).includes(ws))
				await deleteHonchoWorkspace({ baseUrl: HONCHO, workspace: ws, pollMs: 500 });
			await rm(root, { recursive: true, force: true });
		}
		expect(await workspaceIds()).not.toContain(ws);
		expect(await workspaceIds()).toContain(REAL);
	}, 300_000);
});
