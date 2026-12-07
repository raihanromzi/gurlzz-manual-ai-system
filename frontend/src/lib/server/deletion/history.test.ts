import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HISTORY_PATHS, rewriteVaultHistory, VaultDeletionError } from './vault';

// Real git in a throwaway vault. All text is synthetic.
let vault: string;
const git = (...args: string[]) =>
	execFileSync('git', ['-C', vault, ...args], { encoding: 'utf8' }).trim();
const env = {
	...process.env,
	GIT_AUTHOR_NAME: 't',
	GIT_AUTHOR_EMAIL: 't@example.invalid',
	GIT_COMMITTER_NAME: 't',
	GIT_COMMITTER_EMAIL: 't@example.invalid'
};

async function exists(p: string) {
	return access(p).then(
		() => true,
		() => false
	);
}

beforeEach(async () => {
	vault = await mkdtemp(path.join(tmpdir(), 'hermes-history-test-'));
	execFileSync('git', ['init', '-q', vault], { env });
	await mkdir(path.join(vault, 'chats', 'normalized'), { recursive: true });
	await mkdir(path.join(vault, 'reports', 'monthly'), { recursive: true });
	await mkdir(path.join(vault, 'diary'), { recursive: true });
	await writeFile(path.join(vault, 'chats', 'normalized', 'a.jsonl'), 'SYNTH-CHAT-TEXT\n');
	await writeFile(path.join(vault, 'reports', 'monthly', '2026-11.md'), 'SYNTH-REPORT-TEXT\n');
	await writeFile(path.join(vault, 'diary', '2026-12-01.md'), 'SYNTH-DIARY-TEXT\n');
	git('add', '-A');
	execFileSync('git', ['-C', vault, 'commit', '-q', '-m', 'one'], { env });
	await writeFile(path.join(vault, 'diary', '2026-12-02.md'), 'SYNTH-DIARY-TWO\n');
	git('add', '-A');
	execFileSync('git', ['-C', vault, 'commit', '-q', '-m', 'two'], { env });
});
afterEach(async () => {
	await rm(vault, { recursive: true, force: true });
});

describe('vault history rewrite', () => {
	it('removes deleted folders from every commit and keeps the rest', async () => {
		// The deletion removes the chat and report files from the working tree.
		await rm(path.join(vault, 'chats'), { recursive: true, force: true });
		await rm(path.join(vault, 'reports'), { recursive: true, force: true });
		await rm(path.join(vault, 'diary'), { recursive: true, force: true });

		const commits = await rewriteVaultHistory(vault, HISTORY_PATHS);
		expect(commits).toBe(2);

		for (const text of ['SYNTH-CHAT-TEXT', 'SYNTH-REPORT-TEXT', 'SYNTH-DIARY-TEXT']) {
			const hits = git('rev-list', '--all', '--objects');
			expect(hits).not.toContain(text);
			expect(git('log', '--all', '-S', text, '--oneline')).toBe('');
		}
		// Diary is in the rewrite list (F-48), so its old text is gone too.
		expect(git('log', '--all', '-S', 'SYNTH-DIARY-TEXT', '--oneline')).toBe('');
		// The working tree is unchanged: the deleted folders stay deleted.
		expect(await exists(path.join(vault, 'chats'))).toBe(false);
		expect(await exists(path.join(vault, 'diary'))).toBe(false);
		// The rewritten branch has the same number of commits and a clean index.
		expect(git('rev-list', '--count', 'HEAD')).toBe('2');
		expect(git('status', '--porcelain')).toBe('');
	});

	it('removes committed photo files from history too', async () => {
		await mkdir(path.join(vault, 'photos'), { recursive: true });
		await writeFile(path.join(vault, 'photos', 'p.jpg'), 'SYNTH-PHOTO-BYTES\n');
		git('add', '-A');
		execFileSync('git', ['-C', vault, 'commit', '-q', '-m', 'photo'], { env });
		await rm(path.join(vault, 'photos'), { recursive: true, force: true });
		await rewriteVaultHistory(vault, HISTORY_PATHS);
		expect(git('log', '--all', '-S', 'SYNTH-PHOTO-BYTES', '--oneline')).toBe('');
	});

	it('does nothing for a folder that has no history', async () => {
		await rewriteVaultHistory(vault, ['does-not-exist']);
		expect(git('rev-list', '--count', 'HEAD')).toBe('2');
	});

	it('refuses a vault with a remote, because the remote would keep the old history', async () => {
		git('remote', 'add', 'origin', 'https://example.invalid/vault.git');
		await expect(rewriteVaultHistory(vault, HISTORY_PATHS)).rejects.toMatchObject({
			code: 'REMOTE_PRESENT'
		} satisfies Partial<VaultDeletionError>);
	});

	it('refuses paths that could escape the vault or be shell-like', async () => {
		for (const bad of ['../etc', 'a/../b', 'x y', 'a;rm -rf', '/abs']) {
			await expect(rewriteVaultHistory(vault, [bad])).rejects.toMatchObject({ code: 'BAD_PATH' });
		}
	});

	it('returns 0 for a folder that is not a git repository', async () => {
		const plain = await mkdtemp(path.join(tmpdir(), 'hermes-plain-'));
		try {
			expect(await rewriteVaultHistory(plain, HISTORY_PATHS)).toBe(0);
		} finally {
			await rm(plain, { recursive: true, force: true });
		}
	});
});
