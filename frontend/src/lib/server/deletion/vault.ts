// Vault copies that are not plain chat folders: git history and the Obsidian trash (Task 8).
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { contentHash } from './deletion';

export class VaultDeletionError extends Error {
	constructor(
		public code: string,
		message?: string
	) {
		super(message ?? code);
	}
}

function git(vault: string, args: string[]): Promise<string> {
	return new Promise((resolve, reject) => {
		execFile('git', ['-C', vault, ...args], { maxBuffer: 16 * 1024 * 1024 }, (err, stdout) => {
			if (err) reject(err);
			else resolve(stdout);
		});
	});
}

/**
 * Chats are never committed (decision 11), so the history should hold no chat paths.
 * Returns 0 when there is nothing to check. If a chat path is in history, the deletion
 * cannot promise that the data is gone, so it fails with CHATS_IN_HISTORY for the owner to act on.
 */
export async function checkVaultHistory(vault: string): Promise<number> {
	try {
		await git(vault, ['rev-parse', '--verify', 'HEAD']);
	} catch {
		return 0; // not a repository, or no commits yet
	}
	let out: string;
	try {
		out = await git(vault, ['log', '--all', '--name-only', '--format=', '--', 'chats']);
	} catch {
		throw new VaultDeletionError('GIT_ERROR');
	}
	if (out.trim().length > 0) {
		throw new VaultDeletionError(
			'CHATS_IN_HISTORY',
			'chat files are in the vault git history; rewrite history before this can finish'
		);
	}
	return 0;
}

async function walkFiles(dir: string): Promise<string[]> {
	let entries;
	try {
		entries = await fs.readdir(dir, { withFileTypes: true });
	} catch (err) {
		if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
		throw err;
	}
	const files: string[] = [];
	for (const entry of entries) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) files.push(...(await walkFiles(full)));
		else if (entry.isFile()) files.push(full);
	}
	return files;
}

/**
 * Removes trash files whose bytes match a tombstone, i.e. files a deletion already removed
 * and that were later moved to the trash. Other trash files, including diary files, are left alone.
 * Limit: a chat file trashed before any deletion request has no tombstone, so it stays until the owner reviews the trash.
 */
export async function removeTrashByTombstones(
	trashDir: string,
	tombstones: ReadonlySet<string>
): Promise<number> {
	let removed = 0;
	for (const file of await walkFiles(trashDir)) {
		const hash = contentHash(await fs.readFile(file));
		if (tombstones.has(hash)) {
			await fs.unlink(file);
			removed += 1;
		}
	}
	return removed;
}

// Vault folders whose files a full deletion removes. Their history is rewritten so that the old
// text is no longer in any commit (owner decision, F-47). Diary and photos are not listed: no
// deletion category covers them yet.
export const HISTORY_PATHS = ['chats', 'reports'] as const;

const SAFE_HISTORY_PATH = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/;

function run(args: string[], cwd?: string): Promise<string> {
	return new Promise((resolve, reject) => {
		execFile(
			'git',
			args,
			{
				cwd,
				maxBuffer: 64 * 1024 * 1024,
				env: { ...process.env, FILTER_BRANCH_SQUELCH_WARNING: '1' }
			},
			(err, stdout) => {
				if (err) reject(err);
				else resolve(stdout);
			}
		);
	});
}

/**
 * Removes the given vault paths from every commit on every branch and tag, then drops the old
 * objects. Works on a mirror clone, because `git filter-branch` refuses to run while the working
 * tree has changes (a deletion always leaves some). The rewritten refs are then moved back into
 * the vault, and its working tree is kept as it is. Refuses if a remote exists, since a remote
 * would still hold the old history. Returns the number of commits in the vault before the rewrite.
 */
export async function rewriteVaultHistory(
	vault: string,
	paths: readonly string[]
): Promise<number> {
	for (const p of paths) {
		if (!SAFE_HISTORY_PATH.test(p) || p.split('/').includes('..')) {
			throw new VaultDeletionError('BAD_PATH', `unsafe history path: ${p}`);
		}
	}
	try {
		await run(['-C', vault, 'rev-parse', '--verify', 'HEAD']);
	} catch {
		return 0; // not a repository, or no commits yet
	}
	if ((await run(['-C', vault, 'remote'])).trim() !== '') {
		throw new VaultDeletionError(
			'REMOTE_PRESENT',
			'the vault has a git remote; its copy of the history must be rewritten too, so this is not done here'
		);
	}
	let commits: number;
	try {
		commits = Number((await run(['-C', vault, 'rev-list', '--all', '--count'])).trim());
	} catch {
		throw new VaultDeletionError('GIT_ERROR');
	}
	const work = await fs.mkdtemp(path.join(os.tmpdir(), 'hermes-history-'));
	try {
		const bare = path.join(work, 'vault.git');
		await run(['clone', '--mirror', '--quiet', '--no-hardlinks', vault, bare]);
		const removal = `git rm -r --cached --ignore-unmatch -q -- ${paths.join(' ')}`;
		await run(
			['--git-dir', bare, 'filter-branch', '-f', '--index-filter', removal, '--', '--all'],
			work
		);
		const originals = (
			await run(['--git-dir', bare, 'for-each-ref', '--format=%(refname)', 'refs/original/'])
		)
			.split('\n')
			.filter(Boolean);
		for (const ref of originals) await run(['--git-dir', bare, 'update-ref', '-d', ref]);
		await run(['--git-dir', bare, 'reflog', 'expire', '--expire=now', '--all']);
		await run(['--git-dir', bare, 'gc', '--prune=now', '--quiet']);
		await run([
			'-C',
			vault,
			'fetch',
			'--quiet',
			'--force',
			'--update-head-ok',
			bare,
			'+refs/heads/*:refs/heads/*',
			'+refs/tags/*:refs/tags/*'
		]);
		// Move the index to the rewritten HEAD; the working tree is left as it is.
		await run(['-C', vault, 'reset', '--quiet']);
		await run(['-C', vault, 'reflog', 'expire', '--expire=now', '--all']);
		await run(['-C', vault, 'gc', '--prune=now', '--quiet']);
	} finally {
		await fs.rm(work, { recursive: true, force: true });
	}
	return commits;
}
