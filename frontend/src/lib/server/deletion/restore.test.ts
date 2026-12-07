import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { contentHash } from './deletion';
import { RestoreRefused, assertRestorable, tombstonedPaths } from './restore';

describe('restore check (synthetic)', () => {
	let dir: string;
	let store: string;

	beforeEach(async () => {
		dir = await mkdtemp(path.join(tmpdir(), 'restore-'));
		store = path.join(dir, 'tombstones.json');
		await writeFile(store, JSON.stringify({ hashes: [contentHash('SYNTHETIC-DELETED-CHAT')] }));
	});

	afterEach(async () => {
		await rm(dir, { recursive: true, force: true });
	});

	it('flags a restored file whose bytes match a tombstone, and returns the path only', async () => {
		const files = [
			{ path: 'chats/normalized/old.jsonl', content: Buffer.from('SYNTHETIC-DELETED-CHAT') },
			{ path: 'diary/2026-12-06.md', content: Buffer.from('SYNTHETIC-DIARY-KEEP') }
		];
		expect(await tombstonedPaths(store, files)).toEqual(['chats/normalized/old.jsonl']);
		await expect(assertRestorable(store, files)).rejects.toBeInstanceOf(RestoreRefused);
	});

	it('lets a restore through when no file matches', async () => {
		const files = [{ path: 'diary/2026-12-06.md', content: Buffer.from('SYNTHETIC-DIARY-KEEP') }];
		await expect(assertRestorable(store, files)).resolves.toBeUndefined();
	});

	it('does not put the content in the error', async () => {
		const files = [{ path: 'chats/raw/x.txt', content: Buffer.from('SYNTHETIC-DELETED-CHAT') }];
		try {
			await assertRestorable(store, files);
			throw new Error('expected refusal');
		} catch (err) {
			expect(err).toBeInstanceOf(RestoreRefused);
			expect(String((err as Error).message)).not.toContain('SYNTHETIC-DELETED-CHAT');
			expect((err as RestoreRefused).paths).toEqual(['chats/raw/x.txt']);
		}
	});
});
