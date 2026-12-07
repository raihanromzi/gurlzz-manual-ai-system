import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RebuildError, peerFor, rebuildFromVault } from './rebuild';

// A fake Honcho on localhost. Records every write. Synthetic text and names only.
function fakeHoncho() {
	const writes: { path: string; body: any }[] = [];
	const fetchImpl = (async (url: string, init?: RequestInit) => {
		const path = new URL(url).pathname;
		const body = JSON.parse(String(init?.body ?? '{}'));
		writes.push({ path, body });
		const status = path === '/v3/workspaces' ? 201 : 201;
		return new Response('{}', { status, headers: { 'content-type': 'application/json' } });
	}) as typeof fetch;
	return { fetchImpl, writes };
}

const A = 'a'.repeat(64);
const B = 'b'.repeat(64); // tombstoned upload
const line = (id: string, sender: string, text: string, media = false) =>
	JSON.stringify({ id, at: '2026-12-01', sender, text, media }) + '\n';

let root: string;
let vault: string;
let tombstoneFile: string;

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'hermes-rebuild-'));
	vault = path.join(root, 'vault');
	tombstoneFile = path.join(root, 'tombstones.json');
	await mkdir(path.join(vault, 'chats', 'normalized'), { recursive: true });
	await writeFile(
		path.join(vault, 'chats', 'normalized', `${A}.jsonl`),
		line('m1', 'SYNTHETIC-ANA', 'SYNTHETIC-HELLO') +
			line('m2', 'SYNTHETIC-BEN', 'SYNTHETIC-REPLY') +
			line('m3', 'SYNTHETIC-BEN', '', true) +
			line('m4', 'SYNTHETIC-ANA', '   ')
	);
	await writeFile(
		path.join(vault, 'chats', 'normalized', `${B}.jsonl`),
		line('m5', 'SYNTHETIC-ANA', 'SYNTHETIC-DELETED-MARKER')
	);
	await writeFile(tombstoneFile, JSON.stringify({ hashes: [B] }));
});
afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

const base = () => ({ baseUrl: 'http://127.0.0.1:8000/v3', vaultDir: vault, tombstoneFile });

describe('derived memory rebuild', () => {
	it('writes only the kept chat lines, with hashed peer ids', async () => {
		const { fetchImpl, writes } = fakeHoncho();
		const report = await rebuildFromVault({ ...base(), workspace: 'rebuild-test-1', fetchImpl });
		expect(report).toEqual({
			uploads: 1,
			skippedDeleted: 1,
			sessions: 1,
			sessionsAlreadyPresent: 0,
			messages: 2,
			skippedLines: 2
		});
		const sent = writes.filter((w) => w.path.endsWith('/messages')).flatMap((w) => w.body.messages);
		expect(sent).toEqual([
			{ peer_id: peerFor('SYNTHETIC-ANA'), content: 'SYNTHETIC-HELLO' },
			{ peer_id: peerFor('SYNTHETIC-BEN'), content: 'SYNTHETIC-REPLY' }
		]);
		expect(JSON.stringify(writes)).not.toContain('SYNTHETIC-ANA');
	});

	it('does not read a tombstoned upload, so a deleted chat does not return', async () => {
		const { fetchImpl, writes } = fakeHoncho();
		await rebuildFromVault({ ...base(), workspace: 'rebuild-test-2', fetchImpl });
		expect(JSON.stringify(writes)).not.toContain('SYNTHETIC-DELETED-MARKER');
	});

	it('refuses the real workspace and any name that is not a throwaway', async () => {
		const { fetchImpl, writes } = fakeHoncho();
		for (const workspace of ['hermes', 'rehearsal-1', 'Rebuild-1', 'rebuild-../x']) {
			await expect(rebuildFromVault({ ...base(), workspace, fetchImpl })).rejects.toBeInstanceOf(
				RebuildError
			);
		}
		expect(writes).toHaveLength(0);
	});

	it('refuses any host that is not localhost, and writes nothing', async () => {
		const { fetchImpl, writes } = fakeHoncho();
		await expect(
			rebuildFromVault({
				...base(),
				baseUrl: 'http://example.com/v3',
				workspace: 'rebuild-x',
				fetchImpl
			})
		).rejects.toMatchObject({ code: 'NON_LOCAL' });
		expect(writes).toHaveLength(0);
	});

	it('stops with an error when Honcho refuses a write', async () => {
		const failing = (async () => new Response('{}', { status: 500 })) as typeof fetch;
		await expect(
			rebuildFromVault({ ...base(), workspace: 'rebuild-x', fetchImpl: failing })
		).rejects.toMatchObject({ code: 'HTTP_500' });
	});

	it('does nothing when the vault has no chats', async () => {
		const { fetchImpl, writes } = fakeHoncho();
		const report = await rebuildFromVault({
			baseUrl: 'http://127.0.0.1:8000/v3',
			vaultDir: path.join(root, 'empty'),
			tombstoneFile,
			workspace: 'rebuild-empty',
			fetchImpl
		});
		expect(report.messages).toBe(0);
		expect(writes).toHaveLength(0);
	});
});
