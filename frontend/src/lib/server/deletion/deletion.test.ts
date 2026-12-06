import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConsentError, deletionScope } from '../consent/consent';
import {
	NotReachedError,
	assertCollectionAllowed,
	isTombstoned,
	readTombstones,
	runDeletion,
	withdraw,
	type Inventory
} from './deletion';

// Synthetic markers only. Nothing here is real chat content.
const MARKER = 'SYNTHETIC-MARKER-7f3a';

let root: string;

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'hermes-del-'));
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

async function filesUnder(dir: string): Promise<string[]> {
	try {
		const entries = await readdir(dir, { withFileTypes: true, recursive: true });
		return entries.filter((e) => e.isFile()).map((e) => e.name);
	} catch (err) {
		if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
		throw err;
	}
}

async function seed(dir: string, name: string, body = MARKER) {
	await mkdir(dir, { recursive: true });
	await writeFile(path.join(dir, name), body);
}

describe('stop', () => {
	it('blocks collection once consent is stopped', () => {
		const active = { state: 'active' as const, version: 'v1' };
		expect(() => assertCollectionAllowed(active)).not.toThrow();
		const stopped = withdraw(active);
		expect(stopped).toEqual({ state: 'stopped', lastVersion: 'v1' });
		expect(() => assertCollectionAllowed(stopped)).toThrow(ConsentError);
	});

	it('refuses to stop when nothing is active', () => {
		expect(() => withdraw({ state: 'pending' })).toThrow(ConsentError);
	});
});

describe('full deletion across local copies', () => {
	it('removes markers from every reachable copy and leaves the diary alone', async () => {
		const vault = path.join(root, 'vault');
		const raw = path.join(root, 'raw');
		const logs = path.join(root, 'logs');
		const diary = path.join(vault, 'diary');
		await seed(path.join(vault, 'chats', 'normalized'), 'chat.md', `${MARKER}-chat`);
		await seed(raw, 'export.txt', `${MARKER}-raw`);
		await seed(path.join(vault, 'reports'), 'report.md', `${MARKER}-report`);
		await seed(logs, 'session.log', `${MARKER}-log`);
		await seed(diary, 'entry.md', 'MY-DIARY-KEEP');

		const inventory: Inventory = {
			vault_chats: [{ kind: 'dir', label: 'vault chats', path: path.join(vault, 'chats') }],
			raw_exports: [{ kind: 'dir', label: 'raw exports', path: raw }],
			analysis_reports: [{ kind: 'dir', label: 'reports', path: path.join(vault, 'reports') }],
			hermes_logs: [{ kind: 'dir', label: 'hermes logs', path: logs }]
		};

		const tombstonePath = path.join(root, 'state', 'tombstones.json');
		const report = await runDeletion({
			scope: deletionScope('full'),
			inventory,
			tombstonePath,
			now: new Date('2026-12-07T00:00:00Z')
		});

		expect(await filesUnder(path.join(vault, 'chats'))).toEqual([]);
		expect(await filesUnder(raw)).toEqual([]);
		expect(await filesUnder(logs)).toEqual([]);
		expect(await readFile(path.join(diary, 'entry.md'), 'utf8')).toBe('MY-DIARY-KEEP');

		const removed = report.results.filter((r) => r.outcome === 'removed');
		expect(removed.map((r) => r.category).sort()).toEqual(
			['analysis_reports', 'hermes_logs', 'raw_exports', 'vault_chats'].sort()
		);
		expect(report.tombstones).toBe(4);
	});

	it('reports copies it cannot reach as not_reached, never as removed', async () => {
		const inventory: Inventory = {
			honcho_memory: [
				{
					kind: 'external',
					label: 'Honcho memory',
					remove: async () => {
						throw new NotReachedError();
					}
				}
			]
		};
		const report = await runDeletion({
			scope: ['honcho_memory'],
			inventory,
			tombstonePath: path.join(root, 't.json'),
			now: new Date()
		});
		expect(report.results).toEqual([
			{ category: 'honcho_memory', label: 'Honcho memory', outcome: 'not_reached', files: 0 }
		]);
	});

	it('records a failure with an error code and keeps going', async () => {
		const inventory: Inventory = {
			hermes_memory: [
				{ kind: 'dir', label: 'missing-permission dir', path: path.join(root, 'nope') },
				{
					kind: 'external',
					label: 'broken adapter',
					remove: async () => {
						const err = new Error('denied') as NodeJS.ErrnoException;
						err.code = 'EACCES';
						throw err;
					}
				}
			]
		};
		await seed(path.join(root, 'ok'), 'x.md');
		inventory.trash = [{ kind: 'dir', label: 'trash', path: path.join(root, 'ok') }];
		const report = await runDeletion({
			scope: ['hermes_memory', 'trash'],
			inventory,
			tombstonePath: path.join(root, 't.json'),
			now: new Date()
		});
		const byLabel = Object.fromEntries(report.results.map((r) => [r.label, r]));
		expect(byLabel['broken adapter']).toMatchObject({ outcome: 'failed', error: 'EACCES' });
		expect(byLabel['missing-permission dir']?.outcome).toBe('nothing_found');
		expect(byLabel['trash']?.outcome).toBe('removed');
	});

	it('refuses an empty scope', async () => {
		await expect(
			runDeletion({
				scope: [],
				inventory: {},
				tombstonePath: path.join(root, 't.json'),
				now: new Date()
			})
		).rejects.toThrow(ConsentError);
	});
});

describe('partial deletion', () => {
	it('removes only the named category', async () => {
		const raw = path.join(root, 'raw');
		const logs = path.join(root, 'logs');
		await seed(raw, 'export.txt');
		await seed(logs, 'session.log');
		const inventory: Inventory = {
			raw_exports: [{ kind: 'dir', label: 'raw', path: raw }],
			hermes_logs: [{ kind: 'dir', label: 'logs', path: logs }]
		};
		await runDeletion({
			scope: deletionScope('partial', ['raw_exports']),
			inventory,
			tombstonePath: path.join(root, 't.json'),
			now: new Date()
		});
		expect(await readdir(raw)).toEqual([]);
		expect(await readdir(logs)).toEqual(['session.log']);
	});
});

describe('tombstones keep deleted bytes from returning', () => {
	it('refuses the same bytes after deletion and stores only hashes', async () => {
		const raw = path.join(root, 'raw');
		await seed(raw, 'export.txt');
		const tombstonePath = path.join(root, 'state', 't.json');
		await runDeletion({
			scope: ['raw_exports'],
			inventory: { raw_exports: [{ kind: 'dir', label: 'raw', path: raw }] },
			tombstonePath,
			now: new Date()
		});

		expect(await isTombstoned(tombstonePath, MARKER)).toBe(true);
		expect(await isTombstoned(tombstonePath, 'different bytes')).toBe(false);

		const stored = await readFile(tombstonePath, 'utf8');
		expect(stored).not.toContain(MARKER);
		expect((await readTombstones(tombstonePath)).size).toBe(1);
	});

	it('returns an empty set when no store exists yet', async () => {
		expect((await readTombstones(path.join(root, 'none.json'))).size).toBe(0);
	});
});
