import { execFileSync } from 'node:child_process';
import { access, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildInventory, type DeletionPaths } from './config';
import { runDeletion } from './deletion';

// Partial deletes must also rewrite the vault git history of the folders they remove (F-47, F-48).
// Real git in a throwaway vault. All text is synthetic.
let root: string;
let vault: string;
let paths: DeletionPaths;

const env = {
	...process.env,
	GIT_AUTHOR_NAME: 't',
	GIT_AUTHOR_EMAIL: 't@example.invalid',
	GIT_COMMITTER_NAME: 't',
	GIT_COMMITTER_EMAIL: 't@example.invalid'
};
const git = (...args: string[]) =>
	execFileSync('git', ['-C', vault, ...args], { encoding: 'utf8' }).trim();
const commit = (msg: string) => {
	git('add', '-A');
	execFileSync('git', ['-C', vault, 'commit', '-q', '-m', msg], { env });
};
const inHistory = (text: string) => git('log', '--all', '-S', text, '--oneline') !== '';

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'hermes-config-'));
	vault = path.join(root, 'vault');
	await mkdir(vault);
	execFileSync('git', ['init', '-q', vault], { env });
	await mkdir(path.join(vault, 'chats', 'normalized'), { recursive: true });
	await mkdir(path.join(vault, 'reports'), { recursive: true });
	await mkdir(path.join(vault, 'diary'), { recursive: true });
	await writeFile(path.join(vault, 'chats', 'normalized', 'a.jsonl'), 'SYNTH-CFG-CHAT\n');
	await writeFile(path.join(vault, 'reports', 'r.md'), 'SYNTH-CFG-REPORT\n');
	await writeFile(path.join(vault, 'diary', 'd.md'), 'SYNTH-CFG-DIARY\n');
	commit('one');
	paths = {
		vaultDir: vault,
		hermesHome: path.join(root, 'hermes'),
		memoryDir: path.join(root, 'memories'),
		tombstoneFile: path.join(root, 'tombstones.json'),
		honchoUrl: 'http://127.0.0.1:1/v3',
		honchoWorkspace: 'hermes',
		honchoEnabled: false,
		chatIndexFile: path.join(root, 'index.json'),
		reminderFile: path.join(root, 'reminder-settings.json')
	};
});
afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

describe('deletion inventory wiring', () => {
	it('a diary-only delete removes the diary text from history and keeps chats', async () => {
		await runDeletion({
			scope: ['diary'],
			inventory: buildInventory(paths),
			tombstonePath: paths.tombstoneFile,
			now: new Date()
		});
		expect(inHistory('SYNTH-CFG-DIARY')).toBe(false);
		expect(inHistory('SYNTH-CFG-CHAT')).toBe(true);
		expect(inHistory('SYNTH-CFG-REPORT')).toBe(true);
	});

	it('a chats and reports delete rewrites both folders and keeps the diary', async () => {
		await runDeletion({
			scope: ['vault_chats', 'analysis_reports'],
			inventory: buildInventory(paths),
			tombstonePath: paths.tombstoneFile,
			now: new Date()
		});
		expect(inHistory('SYNTH-CFG-CHAT')).toBe(false);
		expect(inHistory('SYNTH-CFG-REPORT')).toBe(false);
		expect(inHistory('SYNTH-CFG-DIARY')).toBe(true);
	});

	it('a chats delete also removes the export reminder settings file', async () => {
		await writeFile(paths.reminderFile, '{"enabled":true,"anchor":"2026-12-01"}');
		const report = await runDeletion({
			scope: ['vault_chats'],
			inventory: buildInventory(paths),
			tombstonePath: paths.tombstoneFile,
			now: new Date()
		});
		expect(report.results.find((r) => r.label.includes('reminder'))?.outcome).toBe('removed');
		await expect(access(paths.reminderFile)).rejects.toThrow();
	});
});
