import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyConsentEvent } from '../consent/store';
import { ConsentError } from '../consent/consent';
import { contentHash } from '../deletion/deletion';
import { importChatExport, type ImportPaths } from './import';
import { ImportError, MAX_UPLOAD_BYTES, parseExport } from './parse';

// Synthetic chats only.
const ANDROID = [
	'12/06/2026, 10:30 - Alex: SYNTHETIC-HELLO',
	'12/06/2026, 10:31 - Sam: SYNTHETIC-REPLY',
	'12/06/2026, 10:32 - Alex: SYNTHETIC-LINE ONE',
	'continued line of the same message',
	'12/06/2026, 10:33 - Sam: <Media omitted>',
	'12/06/2026, 10:34 - Messages and calls are end-to-end encrypted.'
].join('\n');

const IOS = [
	'‎[06/12/2026, 10:30:15] Alex: SYNTHETIC-IOS-HELLO',
	'[06/12/2026, 10:31:02] Sam: image omitted',
	'[06/12/2026, 10:31:40] Alex: SYNTHETIC-IOS-LAST'
].join('\n');

let root: string;
let paths: ImportPaths;
const now = new Date('2026-12-07T00:00:00Z');

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'hermes-import-'));
	paths = {
		vaultDir: path.join(root, 'vault'),
		indexFile: path.join(root, 'data', 'index.json'),
		tombstoneFile: path.join(root, 'data', 'tomb.json'),
		consentFile: path.join(root, 'data', 'consent.json')
	};
	applyConsentEvent(paths.consentFile, { type: 'agree', version: 'v1' }, now);
});
afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

describe('parseExport', () => {
	it('parses Android lines, joins continuation lines, and marks media without storing it', () => {
		const { messages, skippedLines } = parseExport(Buffer.from(ANDROID));
		expect(messages.map((m) => m.sender)).toEqual(['Alex', 'Sam', 'Alex', 'Sam']);
		expect(messages[2].text).toBe('SYNTHETIC-LINE ONE\ncontinued line of the same message');
		expect(messages[3]).toMatchObject({ media: true, text: '' });
		expect(skippedLines).toBe(1); // the encryption notice has no sender, so it is skipped
	});

	it('parses iOS lines with the invisible left-to-right mark', () => {
		const { messages } = parseExport(Buffer.from(IOS));
		expect(messages).toHaveLength(3);
		expect(messages[0]).toMatchObject({ sender: 'Alex', text: 'SYNTHETIC-IOS-HELLO' });
		expect(messages[1]).toMatchObject({ media: true });
	});

	it('refuses empty, oversized, binary and non-UTF-8 input', () => {
		expect(() => parseExport(Buffer.alloc(0))).toThrow(ImportError);
		expect(() => parseExport(Buffer.alloc(MAX_UPLOAD_BYTES + 1, 0x61))).toThrow(
			expect.objectContaining({ code: 'TOO_LARGE' })
		);
		expect(() => parseExport(Buffer.from([0x41, 0x00, 0x42]))).toThrow(
			expect.objectContaining({ code: 'NOT_TEXT' })
		);
		expect(() => parseExport(Buffer.from([0xff, 0xfe, 0xfd]))).toThrow(
			expect.objectContaining({ code: 'NOT_TEXT' })
		);
	});

	it('refuses text with no message in a supported format', () => {
		expect(() => parseExport(Buffer.from('just some notes\nnothing dated'))).toThrow(
			expect.objectContaining({ code: 'NO_MESSAGES' })
		);
	});
});

describe('importChatExport', () => {
	it('writes the raw upload and the normalized messages, and keeps names out of paths', async () => {
		const summary = await importChatExport({ paths, raw: Buffer.from(ANDROID), now });
		expect(summary).toMatchObject({ messages: 4, imported: 4, duplicates: 0, media: 1 });
		const raw = path.join(paths.vaultDir, 'chats', 'raw', `${summary.uploadId}.txt`);
		expect(await readFile(raw, 'utf8')).toBe(ANDROID);
		const norm = await readFile(
			path.join(paths.vaultDir, 'chats', 'normalized', `${summary.uploadId}.jsonl`),
			'utf8'
		);
		expect(norm.trim().split('\n')).toHaveLength(4);
		expect(norm).not.toContain('<Media omitted>');
	});

	it('imports a repeated upload with nothing new and writes nothing twice', async () => {
		await importChatExport({ paths, raw: Buffer.from(ANDROID), now });
		const again = await importChatExport({ paths, raw: Buffer.from(ANDROID), now });
		expect(again).toMatchObject({ imported: 0, alreadyImported: true });
	});

	it('imports only the new messages when a later export overlaps an earlier one', async () => {
		await importChatExport({ paths, raw: Buffer.from(IOS), now });
		const extended = IOS + '\n[06/12/2026, 10:32:00] Sam: SYNTHETIC-NEW-AT-END';
		const summary = await importChatExport({ paths, raw: Buffer.from(extended), now });
		expect(summary).toMatchObject({ messages: 4, imported: 1, duplicates: 3 });
	});

	it('finishes an interrupted import on the next run without duplicates', async () => {
		// Simulate a stop after the normalized file was written but before the index was saved.
		const first = await importChatExport({ paths, raw: Buffer.from(IOS), now });
		await rm(paths.indexFile); // index lost, normalized file kept
		const retry = await importChatExport({ paths, raw: Buffer.from(IOS), now });
		expect(retry).toMatchObject({ alreadyImported: true, imported: 0 });
		const next = await importChatExport({
			paths,
			raw: Buffer.from(IOS + '\n[06/12/2026, 10:40:00] Sam: SYNTHETIC-AFTER-RETRY'),
			now
		});
		expect(next.imported).toBe(1); // the earlier three are not written again
		expect(first.imported).toBe(3);
	});

	it('refuses an upload that was deleted before (tombstone)', async () => {
		const { createHash } = await import('node:crypto');
		const uploadId = createHash('sha256').update(Buffer.from(ANDROID)).digest('hex');
		await mkdir(path.dirname(paths.tombstoneFile), { recursive: true });
		await writeFile(paths.tombstoneFile, JSON.stringify({ hashes: [uploadId] }));
		await expect(
			importChatExport({ paths, raw: Buffer.from(ANDROID), now })
		).rejects.toBeInstanceOf(ConsentError);
	});

	it('refuses to import when consent is not active', async () => {
		applyConsentEvent(paths.consentFile, { type: 'stop' }, now);
		await expect(
			importChatExport({ paths, raw: Buffer.from(ANDROID), now })
		).rejects.toBeInstanceOf(ConsentError);
		await expect(readdir(path.join(paths.vaultDir, 'chats'))).rejects.toThrow();
	});

	it('stores message text as data and never as markup', async () => {
		const hostile = '12/06/2026, 10:30 - Alex: <script>alert(1)</script> ../../etc/passwd';
		const summary = await importChatExport({ paths, raw: Buffer.from(hostile), now });
		const norm = await readFile(
			path.join(paths.vaultDir, 'chats', 'normalized', `${summary.uploadId}.jsonl`),
			'utf8'
		);
		expect(JSON.parse(norm.trim()).text).toBe('<script>alert(1)</script> ../../etc/passwd');
		expect(contentHash(Buffer.from(hostile))).toBe(summary.uploadId);
	});
});
