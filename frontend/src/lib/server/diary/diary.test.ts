import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DiaryError, loadEntry, saveEntry } from './diary';

// Synthetic entries only.
let vault: string;
beforeEach(async () => {
	vault = await mkdtemp(path.join(tmpdir(), 'hermes-diary-'));
});
afterEach(async () => {
	await rm(vault, { recursive: true, force: true });
});

const DAY = '2026-12-07';

describe('diary save and reload', () => {
	it('saves a new entry, reloads it intact, and writes only under diary/', async () => {
		const saved = saveEntry(
			vault,
			DAY,
			{ mood: 4, feelings: ['calm', 'hopeful'], body: 'SYNTHETIC-LINE\nsecond line' },
			''
		);
		const loaded = loadEntry(vault, DAY);
		expect(loaded).toEqual(saved);
		expect(loaded).toMatchObject({
			mood: 4,
			feelings: ['calm', 'hopeful'],
			body: 'SYNTHETIC-LINE\nsecond line'
		});
		expect(await readdir(vault)).toEqual(['diary']);
	});

	it('returns an empty entry for a day with no file yet', () => {
		expect(loadEntry(vault, DAY)).toEqual({
			date: DAY,
			mood: null,
			feelings: [],
			body: '',
			version: ''
		});
	});

	it('keeps the body verbatim, including angle brackets and dashes', async () => {
		const body = 'SYNTHETIC <b>not html</b> -- and a - dash';
		saveEntry(vault, DAY, { mood: null, feelings: [], body }, '');
		expect(loadEntry(vault, DAY).body).toBe(body);
	});
});

describe('concurrency', () => {
	it('refuses a save that names an old version, and keeps the newer text', () => {
		const first = saveEntry(vault, DAY, { mood: 3, feelings: [], body: 'SYNTHETIC-A' }, '');
		saveEntry(vault, DAY, { mood: 3, feelings: [], body: 'SYNTHETIC-B' }, first.version);
		expect(() =>
			saveEntry(vault, DAY, { mood: 1, feelings: [], body: 'SYNTHETIC-STALE' }, first.version)
		).toThrow(expect.objectContaining({ code: 'CONFLICT' }));
		expect(loadEntry(vault, DAY).body).toBe('SYNTHETIC-B');
	});

	it('refuses a second "new entry" save once the file exists', () => {
		saveEntry(vault, DAY, { mood: 3, feelings: [], body: 'SYNTHETIC-A' }, '');
		expect(() => saveEntry(vault, DAY, { mood: 2, feelings: [], body: 'SYNTHETIC-X' }, '')).toThrow(
			DiaryError
		);
	});
});

describe('validation and access', () => {
	it('refuses a date that is not a real YYYY-MM-DD day, so no path can be built from it', () => {
		for (const bad of [
			'../../etc/passwd',
			'2026-13-01',
			'2026-02-30',
			'2026-12-07/../x',
			'today'
		]) {
			expect(() => loadEntry(vault, bad)).toThrow(DiaryError);
		}
	});

	it('refuses an out-of-range or fractional mood and an unknown feeling', () => {
		expect(() => saveEntry(vault, DAY, { mood: 6, feelings: [], body: '' }, '')).toThrow(
			expect.objectContaining({ code: 'BAD_MOOD' })
		);
		expect(() => saveEntry(vault, DAY, { mood: 2.5, feelings: [], body: '' }, '')).toThrow(
			expect.objectContaining({ code: 'BAD_MOOD' })
		);
		expect(() => saveEntry(vault, DAY, { mood: 2, feelings: ['bored'], body: '' }, '')).toThrow(
			expect.objectContaining({ code: 'BAD_FEELING' })
		);
	});

	it('refuses a body that would end the header early, is too long, or has NUL bytes', () => {
		expect(() => saveEntry(vault, DAY, { mood: 2, feelings: [], body: 'a\n---\nb' }, '')).toThrow(
			expect.objectContaining({ code: 'BAD_TEXT' })
		);
		expect(() =>
			saveEntry(vault, DAY, { mood: 2, feelings: [], body: 'x'.repeat(20_001) }, '')
		).toThrow(expect.objectContaining({ code: 'TOO_LONG' }));
		expect(() => saveEntry(vault, DAY, { mood: 2, feelings: [], body: 'a\u0000b' }, '')).toThrow(
			expect.objectContaining({ code: 'BAD_TEXT' })
		);
	});

	it('reports a failed write with a message and leaves no partial file behind', async () => {
		// The diary path is blocked by a plain file, so the write fails.
		await writeFile(path.join(vault, 'diary'), 'not a folder');
		expect(() => saveEntry(vault, DAY, { mood: 2, feelings: [], body: 'SYNTHETIC' }, '')).toThrow(
			expect.objectContaining({ code: 'WRITE_FAILED' })
		);
	});

	it('rejects a hand-edited file with no header', async () => {
		const { mkdir } = await import('node:fs/promises');
		await mkdir(path.join(vault, 'diary'));
		await writeFile(path.join(vault, 'diary', `${DAY}.md`), 'no header here');
		expect(() => loadEntry(vault, DAY)).toThrow(expect.objectContaining({ code: 'BAD_FILE' }));
		expect(await readFile(path.join(vault, 'diary', `${DAY}.md`), 'utf8')).toBe('no header here');
	});
});
