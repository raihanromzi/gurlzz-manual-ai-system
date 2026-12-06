// Vault copies that are not plain chat folders: git history and the Obsidian trash (Task 8).
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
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
