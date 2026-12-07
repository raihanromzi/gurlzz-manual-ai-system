// Chat import (Task 9). Order of work, so an interrupted import can be re-run safely:
//   1. consent must be active, and the upload must not be a deleted one (tombstone)
//   2. the raw upload is written to chats/raw/<sha256>.txt (kept, git-ignored)
//   3. the new messages are written to chats/normalized/<sha256>.jsonl (atomic rename)
//   4. only then are their ids added to the dedupe index (outside the vault)
// If a run stops after step 3, the next run finds the normalized file and adds its ids to
// the index, so nothing is written twice. File names come from the hash only, never from
// the uploaded name, so the upload cannot choose a path.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { assertCollectionAllowed, ConsentError } from '../consent/consent';
import { readConsent } from '../consent/store';
import { readTombstones } from '../deletion/deletion';
import { ImportError, parseExport, type ParsedMessage } from './parse';

export type ImportPaths = {
	vaultDir: string;
	indexFile: string;
	tombstoneFile: string;
	consentFile: string;
};

export type ImportSummary = {
	uploadId: string;
	messages: number; // messages in the export
	imported: number; // new messages written to the vault
	duplicates: number; // messages already in the vault
	media: number; // messages that had an attachment (attachment not stored)
	skippedLines: number;
	alreadyImported: boolean; // the same upload was imported before
};

function writeAtomic(file: string, data: string | Buffer): void {
	mkdirSync(dirname(file), { recursive: true });
	const tmp = `${file}.tmp`;
	writeFileSync(tmp, data, { mode: 0o600 });
	renameSync(tmp, file);
}

function readIndex(file: string): Set<string> {
	if (!existsSync(file)) return new Set();
	return new Set(JSON.parse(readFileSync(file, 'utf8')) as string[]);
}

function writeIndex(file: string, ids: Set<string>): void {
	writeAtomic(file, JSON.stringify([...ids].sort()));
}

function readNormalizedIds(file: string): string[] {
	return readFileSync(file, 'utf8')
		.split('\n')
		.filter((l) => l.length > 0)
		.map((l) => (JSON.parse(l) as { id: string }).id);
}

export async function importChatExport(opts: {
	paths: ImportPaths;
	raw: Buffer;
	now: Date;
}): Promise<ImportSummary> {
	const { paths } = opts;
	assertCollectionAllowed(readConsent(paths.consentFile).state);

	const uploadId = createHash('sha256').update(opts.raw).digest('hex');
	const tombstones = await readTombstones(paths.tombstoneFile);
	if (tombstones.has(uploadId)) {
		throw new ConsentError('This export was deleted before and cannot be imported again.');
	}

	const parsed = parseExport(opts.raw);
	const rawFile = join(paths.vaultDir, 'chats', 'raw', `${uploadId}.txt`);
	const normFile = join(paths.vaultDir, 'chats', 'normalized', `${uploadId}.jsonl`);
	const index = readIndex(paths.indexFile);
	const media = parsed.messages.filter((m) => m.media).length;

	// Already imported (fully or after an interrupted run): bring the index up to date, write nothing new.
	if (existsSync(normFile)) {
		for (const id of readNormalizedIds(normFile)) index.add(id);
		writeIndex(paths.indexFile, index);
		return summary(uploadId, parsed.messages.length, 0, parsed, media, true);
	}

	if (!existsSync(rawFile)) writeAtomic(rawFile, opts.raw);

	const seenInUpload = new Set<string>();
	const fresh: ParsedMessage[] = [];
	for (const m of parsed.messages) {
		if (index.has(m.id) || seenInUpload.has(m.id)) continue;
		seenInUpload.add(m.id);
		fresh.push(m);
	}
	const body = fresh.map((m) => JSON.stringify(m)).join('\n') + (fresh.length ? '\n' : '');
	writeAtomic(normFile, body);
	for (const m of fresh) index.add(m.id);
	writeIndex(paths.indexFile, index);

	return summary(uploadId, parsed.messages.length, fresh.length, parsed, media, false);
}

function summary(
	uploadId: string,
	messages: number,
	imported: number,
	parsed: { skippedLines: number },
	media: number,
	alreadyImported: boolean
): ImportSummary {
	return {
		uploadId,
		messages,
		imported,
		duplicates: messages - imported,
		media,
		skippedLines: parsed.skippedLines,
		alreadyImported
	};
}

export { ImportError };
