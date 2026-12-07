// Task 8 rehearsal against the live local Honcho. Opt-in: runs only with HONCHO_REHEARSAL=1.
// It creates a throwaway workspace named rehearsal-<time> and temp folders for the vault,
// Hermes memory and logs. Every marker is synthetic. The real `hermes` workspace and the
// real vault are never touched: the test refuses to delete any workspace not named rehearsal-*.
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { deletionScope } from '../consent/consent';
import { buildInventory } from './config';
import { runDeletion } from './deletion';
import { deleteHonchoWorkspace } from './honcho';

const HONCHO = 'http://127.0.0.1:8000/v3';
const REAL_WORKSPACE = 'hermes';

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

describe.skipIf(process.env.HONCHO_REHEARSAL !== '1')('Task 8 rehearsal on live Honcho', () => {
	it('deletes only the throwaway workspace and clears every synthetic copy', async () => {
		const ws = `rehearsal-${Date.now()}`;
		expect(ws.startsWith('rehearsal-')).toBe(true);
		expect(ws).not.toBe(REAL_WORKSPACE);

		const root = await mkdtemp(path.join(tmpdir(), 'hermes-rehearsal-'));
		try {
			const vault = path.join(root, 'vault');
			const hermesHome = path.join(root, 'hermes-home');
			const memoryDir = path.join(root, 'memories');
			const tombstoneFile = path.join(hermesHome, 'data', 'tombstones.json');

			// Synthetic copies on disk. The diary must survive.
			const write = async (file: string, body: string) => {
				await mkdir(path.dirname(file), { recursive: true });
				await writeFile(file, body);
			};
			await write(path.join(vault, 'chats', 'normalized', 'chat.md'), 'SYNTHETIC-REHEARSAL-CHAT');
			await write(path.join(vault, 'chats', 'raw', 'export.txt'), 'SYNTHETIC-REHEARSAL-RAW');
			await write(path.join(vault, 'reports', 'r.md'), 'SYNTHETIC-REHEARSAL-REPORT');
			await write(path.join(vault, 'diary', 'entry.md'), 'SYNTHETIC-REHEARSAL-DIARY-KEEP');
			await write(path.join(vault, '.trash', 'old-chat.md'), 'SYNTHETIC-REHEARSAL-CHAT');
			await write(path.join(vault, '.trash', 'old-diary.md'), 'SYNTHETIC-REHEARSAL-DIARY-KEEP');
			await write(path.join(memoryDir, 'MEMORY.md'), 'SYNTHETIC-REHEARSAL-MEMORY');
			await write(path.join(memoryDir, 'USER.md'), 'SYNTHETIC-REHEARSAL-USER');
			await write(path.join(hermesHome, 'logs', 'hermes.log'), 'SYNTHETIC-REHEARSAL-LOG');

			// Git history of the vault: diary only (decision 11).
			const gitEnv = {
				...process.env,
				GIT_AUTHOR_NAME: 't',
				GIT_AUTHOR_EMAIL: 't@t',
				GIT_COMMITTER_NAME: 't',
				GIT_COMMITTER_EMAIL: 't@t'
			};
			execFileSync('git', ['init', '-q'], { cwd: vault, env: gitEnv });
			execFileSync('git', ['add', 'diary'], { cwd: vault, env: gitEnv });
			execFileSync('git', ['commit', '-q', '-m', 'docs: diary'], { cwd: vault, env: gitEnv });

			// Synthetic Honcho data in the throwaway workspace.
			expect((await api('POST', '/workspaces', { id: ws })).status).toBe(201);
			await api('POST', `/workspaces/${ws}/sessions`, { id: 'rs1' });
			await api('POST', `/workspaces/${ws}/sessions`, { id: 'rs2' });
			await api('POST', `/workspaces/${ws}/sessions/rs1/messages`, {
				messages: [{ peer_id: 'rehearsal-peer', content: 'SYNTHETIC-REHEARSAL-HONCHO-MSG' }]
			});
			await api('POST', `/workspaces/${ws}/conclusions`, {
				conclusions: [
					{
						content: 'SYNTHETIC-REHEARSAL-HONCHO-CONCLUSION',
						observer_id: 'rehearsal-peer',
						observed_id: 'rehearsal-peer'
					}
				]
			});
			expect(await sessionTotal(ws)).toBe(2);

			const hermesBefore = await sessionTotal(REAL_WORKSPACE);

			const report = await runDeletion({
				scope: deletionScope('full'),
				inventory: buildInventory({
					vaultDir: vault,
					hermesHome,
					memoryDir,
					tombstoneFile,
					honchoUrl: HONCHO,
					honchoWorkspace: ws,
					honchoEnabled: true,
					chatIndexFile: path.join(hermesHome, 'data', 'chat-index.json'),
					reminderFile: path.join(hermesHome, 'data', 'reminder-settings.json')
				}),
				tombstonePath: tombstoneFile,
				now: new Date()
			});

			const outcome = (prefix: string) => report.results.find((r) => r.label.startsWith(prefix));
			expect(outcome('Honcho workspace')).toMatchObject({ outcome: 'removed', files: 3 });
			expect(outcome('vault git history')).toMatchObject({ outcome: 'nothing_found' });
			expect(outcome('vault trash')).toMatchObject({ outcome: 'removed', files: 1 });
			expect(outcome('vault chats')).toMatchObject({ outcome: 'removed' });
			expect(outcome('Hermes memory')).toMatchObject({ outcome: 'removed', files: 2 });

			// Disk: markers gone, diary kept.
			expect(await readdir(path.join(vault, 'chats', 'normalized'))).toEqual([]);
			expect(await readdir(path.join(vault, 'chats', 'raw'))).toEqual([]);
			expect(await readdir(path.join(vault, 'reports'))).toEqual([]);
			expect(await readFile(path.join(vault, 'diary', 'entry.md'), 'utf8')).toBe(
				'SYNTHETIC-REHEARSAL-DIARY-KEEP'
			);
			expect(await readFile(path.join(vault, '.trash', 'old-diary.md'), 'utf8')).toBe(
				'SYNTHETIC-REHEARSAL-DIARY-KEEP'
			);
			await expect(readFile(path.join(vault, '.trash', 'old-chat.md'))).rejects.toThrow();
			await expect(readFile(path.join(memoryDir, 'MEMORY.md'))).rejects.toThrow();

			// Honcho: throwaway workspace gone, real workspace untouched.
			const after = await workspaceIds();
			expect(after).not.toContain(ws);
			expect(after).toContain(REAL_WORKSPACE);
			expect(await sessionTotal(REAL_WORKSPACE)).toBe(hermesBefore);

			// Does Honcho recreate a deleted workspace when something is written to it?
			await api('POST', `/workspaces/${ws}/sessions`, { id: 'after-delete' });
			const recreated = (await workspaceIds()).includes(ws);
			console.log(`[rehearsal] write to deleted workspace recreated it: ${recreated}`);

			// Clean up anything the probe created, through the same adapter.
			if (recreated) await deleteHonchoWorkspace({ baseUrl: HONCHO, workspace: ws, pollMs: 500 });
			expect(await workspaceIds()).not.toContain(ws);
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	}, 300_000);
});
