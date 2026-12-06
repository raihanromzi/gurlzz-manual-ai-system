import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { contentHash } from './deletion';
import { checkVaultHistory, removeTrashByTombstones } from './vault';

// Temp repos and folders only. Synthetic content.
let root: string;

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'hermes-vault-'));
});
afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

function git(cwd: string, args: string[]) {
	execFileSync('git', args, {
		cwd,
		stdio: 'ignore',
		env: {
			...process.env,
			GIT_AUTHOR_NAME: 't',
			GIT_AUTHOR_EMAIL: 't@t',
			GIT_COMMITTER_NAME: 't',
			GIT_COMMITTER_EMAIL: 't@t'
		}
	});
}

describe('vault git history check', () => {
	it('returns 0 for a folder that is not a repository', async () => {
		expect(await checkVaultHistory(root)).toBe(0);
	});

	it('returns 0 for a repository with no commits', async () => {
		git(root, ['init', '-q']);
		expect(await checkVaultHistory(root)).toBe(0);
	});

	it('returns 0 when history holds only diary paths', async () => {
		git(root, ['init', '-q']);
		await mkdir(path.join(root, 'diary'));
		await writeFile(path.join(root, 'diary', 'entry.md'), 'synthetic diary');
		git(root, ['add', '.']);
		git(root, ['commit', '-q', '-m', 'docs: diary']);
		expect(await checkVaultHistory(root)).toBe(0);
	});

	it('fails with CHATS_IN_HISTORY when a chat path was ever committed', async () => {
		git(root, ['init', '-q']);
		await mkdir(path.join(root, 'chats', 'normalized'), { recursive: true });
		await writeFile(path.join(root, 'chats', 'normalized', 'c.md'), 'synthetic chat');
		git(root, ['add', '-f', '.']);
		git(root, ['commit', '-q', '-m', 'chore: chat']);
		await expect(checkVaultHistory(root)).rejects.toMatchObject({ code: 'CHATS_IN_HISTORY' });
	});
});

describe('trash removal by tombstone', () => {
	it('removes trash files whose bytes match a tombstone and keeps the rest', async () => {
		const trash = path.join(root, '.trash');
		await mkdir(path.join(trash, 'nested'), { recursive: true });
		await writeFile(path.join(trash, 'old-chat.md'), 'SYNTHETIC-DELETED-CHAT');
		await writeFile(path.join(trash, 'nested', 'diary-entry.md'), 'SYNTHETIC-DIARY-KEEP');
		const tombstones = new Set([contentHash('SYNTHETIC-DELETED-CHAT')]);

		const removed = await removeTrashByTombstones(trash, tombstones);

		expect(removed).toBe(1);
		expect(await readdir(path.join(trash, 'nested'))).toEqual(['diary-entry.md']);
		expect(await readdir(trash)).toEqual(['nested']);
	});

	it('returns 0 when there is no trash folder', async () => {
		expect(await removeTrashByTombstones(path.join(root, 'missing'), new Set())).toBe(0);
	});
});
