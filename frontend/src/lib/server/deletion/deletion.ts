/**
 * Stop and deletion controls (Task 8).
 * Deletes her data across the inventory of local copies. It never touches the diary.
 * Logs hold outcomes and counts only, never file names or content.
 * Tombstones keep SHA-256 hashes of deleted files (never content) so a restore or
 * re-import of the same bytes is refused.
 */
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { ConsentError, canCollect, transition } from '../consent/consent';
import type { ConsentState, DeletionCategory } from '../consent/consent';

/** Thrown by an external adapter when a copy cannot be reached from this system. */
export class NotReachedError extends Error {}

export type Target =
	| { kind: 'dir'; label: string; path: string }
	| { kind: 'files'; label: string; paths: string[] }
	| { kind: 'external'; label: string; remove: () => Promise<number> };

export type Inventory = Partial<Record<DeletionCategory, Target[]>>;

export type Outcome = 'removed' | 'nothing_found' | 'not_reached' | 'failed';

export type TargetResult = {
	category: DeletionCategory;
	label: string;
	outcome: Outcome;
	files: number;
	error?: string;
};

export type DeletionReport = {
	at: string;
	scope: DeletionCategory[];
	results: TargetResult[];
	tombstones: number;
};

/** Stop blocks collection and analysis. It does not delete anything. */
export function withdraw(state: ConsentState): ConsentState {
	return transition(state, { type: 'stop' });
}

/** Guard for every collection or analysis path. */
export function assertCollectionAllowed(state: ConsentState): void {
	if (!canCollect(state))
		throw new ConsentError('Collection is not allowed: consent is not active.');
}

export function contentHash(content: Buffer | string): string {
	return createHash('sha256').update(content).digest('hex');
}

/** Removes every file under dir (keeps dir). Returns the hashes of removed files. */
async function clearDir(dir: string): Promise<{ hashes: string[] }> {
	const hashes: string[] = [];
	async function walk(current: string): Promise<void> {
		let entries;
		try {
			entries = await fs.readdir(current, { withFileTypes: true });
		} catch (err) {
			if ((err as NodeJS.ErrnoException).code === 'ENOENT') return;
			throw err;
		}
		for (const entry of entries) {
			const full = path.join(current, entry.name);
			if (entry.isDirectory()) {
				await walk(full);
				await fs.rmdir(full);
			} else if (entry.isFile() || entry.isSymbolicLink()) {
				const data = entry.isFile() ? await fs.readFile(full) : Buffer.alloc(0);
				hashes.push(contentHash(data));
				await fs.unlink(full);
			}
		}
	}
	await walk(dir);
	return { hashes };
}

async function runTarget(
	category: DeletionCategory,
	target: Target
): Promise<{ result: TargetResult; hashes: string[] }> {
	const base = { category, label: target.label };
	try {
		if (target.kind === 'dir') {
			const { hashes } = await clearDir(target.path);
			const outcome: Outcome = hashes.length === 0 ? 'nothing_found' : 'removed';
			return { result: { ...base, outcome, files: hashes.length }, hashes };
		}
		if (target.kind === 'files') {
			const hashes: string[] = [];
			for (const file of target.paths) {
				try {
					const data = await fs.readFile(file);
					hashes.push(contentHash(data));
					await fs.unlink(file);
				} catch (err) {
					if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
				}
			}
			const outcome: Outcome = hashes.length === 0 ? 'nothing_found' : 'removed';
			return { result: { ...base, outcome, files: hashes.length }, hashes };
		}
		const files = await target.remove();
		return {
			result: { ...base, outcome: files === 0 ? 'nothing_found' : 'removed', files },
			hashes: []
		};
	} catch (err) {
		if (err instanceof NotReachedError) {
			return { result: { ...base, outcome: 'not_reached', files: 0 }, hashes: [] };
		}
		const code = (err as NodeJS.ErrnoException).code ?? 'UNKNOWN';
		return { result: { ...base, outcome: 'failed', files: 0, error: code }, hashes: [] };
	}
}

/** Reads the tombstone store (a JSON list of hashes, kept outside the vault). */
export async function readTombstones(storePath: string): Promise<Set<string>> {
	try {
		const parsed = JSON.parse(await fs.readFile(storePath, 'utf8')) as { hashes: string[] };
		return new Set(parsed.hashes);
	} catch (err) {
		if ((err as NodeJS.ErrnoException).code === 'ENOENT') return new Set();
		throw err;
	}
}

async function addTombstones(storePath: string, hashes: string[]): Promise<number> {
	const existing = await readTombstones(storePath);
	for (const h of hashes) existing.add(h);
	await fs.mkdir(path.dirname(storePath), { recursive: true });
	await fs.writeFile(storePath, JSON.stringify({ hashes: [...existing].sort() }), { mode: 0o600 });
	return existing.size;
}

/** True when the bytes match something deleted before. Import and restore must refuse these. */
export async function isTombstoned(storePath: string, content: Buffer | string): Promise<boolean> {
	return (await readTombstones(storePath)).has(contentHash(content));
}

/**
 * Runs a deletion for the given categories. Every reachable copy is removed, and any
 * copy that cannot be reached is reported as `not_reached` rather than as success.
 * Tombstones are written for every removed file, even if another target failed.
 */
export async function runDeletion(opts: {
	scope: readonly DeletionCategory[];
	inventory: Inventory;
	tombstonePath: string;
	now: Date;
}): Promise<DeletionReport> {
	if (opts.scope.length === 0) throw new ConsentError('Deletion needs at least one category.');
	const results: TargetResult[] = [];
	let tombstones = (await readTombstones(opts.tombstonePath)).size;
	for (const category of opts.scope) {
		for (const target of opts.inventory[category] ?? []) {
			const { result, hashes } = await runTarget(category, target);
			results.push(result);
			// Write tombstones at once, so a later target (the trash) can match what was just removed.
			if (hashes.length) tombstones = await addTombstones(opts.tombstonePath, hashes);
		}
	}
	return { at: opts.now.toISOString(), scope: [...opts.scope], results, tombstones };
}
