import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listReports } from './list';

let vault: string;
beforeEach(async () => {
	vault = await mkdtemp(path.join(tmpdir(), 'hermes-reports-'));
	await mkdir(path.join(vault, 'reports', 'monthly'), { recursive: true });
	await mkdir(path.join(vault, 'reports', 'yearly'), { recursive: true });
	await mkdir(path.join(vault, 'critiques', 'owner_private'), { recursive: true });
	await writeFile(path.join(vault, 'reports', 'monthly', '2026-11.md'), 'SYNTHETIC-NOV');
	await writeFile(path.join(vault, 'reports', 'monthly', '2026-12.md'), 'SYNTHETIC-DEC');
	await writeFile(path.join(vault, 'reports', 'monthly', 'notes.txt'), 'SYNTHETIC-NOT-A-REPORT');
	await writeFile(path.join(vault, 'reports', 'yearly', '2026.md'), 'SYNTHETIC-YEAR');
	await writeFile(
		path.join(vault, 'critiques', 'owner_private', '2026-12-06-own_messages.md'),
		'SYNTHETIC-COACHING'
	);
});
afterEach(async () => {
	await rm(vault, { recursive: true, force: true });
});

describe('saved reports list', () => {
	it('lists only report files, newest period first, and never coaching', () => {
		const all = listReports(vault);
		expect(all.map((r) => `${r.kind} ${r.period}`)).toEqual([
			'monthly 2026-12',
			'monthly 2026-11',
			'yearly 2026'
		]);
		expect(JSON.stringify(all)).not.toContain('SYNTHETIC-COACHING');
		expect(JSON.stringify(all)).not.toContain('SYNTHETIC-NOT-A-REPORT');
	});

	it('returns nothing when the vault has no reports', () => {
		expect(listReports(path.join(vault, 'empty'))).toEqual([]);
	});
});
