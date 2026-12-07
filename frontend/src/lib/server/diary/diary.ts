// Diary entries (Task 11). One markdown file per day in vault/diary/. Entries are the owner's
// own text. They never enter the chat folders and are never part of a chat deletion (consent-design.md).
// A save must name the version it replaces, so two open tabs cannot overwrite each other silently.
import { createHash } from 'node:crypto';
import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	writeFileSync
} from 'node:fs';
import { join } from 'node:path';
import { FEELINGS, type Feeling } from '../../diary-feelings';

export const MAX_BODY_CHARS = 20_000;

export class DiaryError extends Error {
	constructor(
		public code: string,
		message?: string
	) {
		super(message ?? code);
	}
}

export type DiaryEntry = {
	date: string; // YYYY-MM-DD
	mood: number | null; // 1 (low) to 5 (high)
	feelings: Feeling[];
	body: string;
	version: string; // hash of the stored file; empty when the entry does not exist yet
};

export type DiaryInput = { mood: number | null; feelings: string[]; body: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function diaryFile(vaultDir: string, date: string): string {
	if (!DATE.test(date)) throw new DiaryError('BAD_DATE', 'the date must be YYYY-MM-DD');
	const d = new Date(`${date}T00:00:00Z`);
	if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date) {
		throw new DiaryError('BAD_DATE', 'not a real calendar date');
	}
	return join(vaultDir, 'diary', `${date}.md`);
}

function hash(text: string): string {
	return createHash('sha256').update(text).digest('hex');
}

function serialize(date: string, input: DiaryInput): string {
	const feelings = input.feelings.join(', ');
	return `---\ndate: ${date}\nmood: ${input.mood ?? ''}\nfeelings: ${feelings}\n---\n${input.body}`;
}

function parse(date: string, text: string): DiaryEntry {
	const lines = text.split('\n');
	if (lines[0] !== '---') throw new DiaryError('BAD_FILE', 'diary file has no header');
	const end = lines.indexOf('---', 1);
	if (end < 0) throw new DiaryError('BAD_FILE', 'diary file header is not closed');
	const field = (name: string) =>
		lines
			.slice(1, end)
			.find((l) => l.startsWith(`${name}:`))
			?.slice(name.length + 1)
			.trim() ?? '';
	const moodText = field('mood');
	const feelings = field('feelings')
		.split(',')
		.map((f) => f.trim())
		.filter((f): f is Feeling => (FEELINGS as readonly string[]).includes(f));
	return {
		date,
		mood: moodText === '' ? null : Number(moodText),
		feelings,
		body: lines.slice(end + 1).join('\n'),
		version: hash(text)
	};
}

export function loadEntry(vaultDir: string, date: string): DiaryEntry {
	const file = diaryFile(vaultDir, date);
	if (!existsSync(file)) {
		return { date, mood: null, feelings: [], body: '', version: '' };
	}
	return parse(date, readFileSync(file, 'utf8'));
}

export function validate(input: DiaryInput): DiaryInput {
	if (
		input.mood !== null &&
		!(Number.isInteger(input.mood) && input.mood >= 1 && input.mood <= 5)
	) {
		throw new DiaryError('BAD_MOOD', 'mood must be a whole number from 1 to 5');
	}
	for (const f of input.feelings) {
		if (!(FEELINGS as readonly string[]).includes(f)) {
			throw new DiaryError('BAD_FEELING', `unknown feeling: ${f}`);
		}
	}
	if (input.body.length > MAX_BODY_CHARS) throw new DiaryError('TOO_LONG', 'entry is too long');
	if (input.body.includes('\u0000'))
		throw new DiaryError('BAD_TEXT', 'entry has invalid characters');
	// The header is line-based, so a line of exactly '---' in the body would end it early in readers.
	if (input.body.split('\n').some((l) => l === '---')) {
		throw new DiaryError('BAD_TEXT', 'a line with only --- is not allowed in an entry');
	}
	return { mood: input.mood, feelings: [...new Set(input.feelings)], body: input.body };
}

/**
 * Saves the day's entry. `expectedVersion` is the version the caller last read ('' for a new
 * entry). A mismatch means the entry changed elsewhere, and nothing is written.
 */
export function saveEntry(
	vaultDir: string,
	date: string,
	input: DiaryInput,
	expectedVersion: string
): DiaryEntry {
	const file = diaryFile(vaultDir, date);
	const clean = validate(input); // bad input is reported before any version check
	const current = existsSync(file) ? hash(readFileSync(file, 'utf8')) : '';
	if (current !== expectedVersion) {
		throw new DiaryError('CONFLICT', 'this entry changed elsewhere; reload before saving');
	}
	const text = serialize(date, clean);
	try {
		mkdirSync(join(vaultDir, 'diary'), { recursive: true });
		const tmp = `${file}.tmp`;
		writeFileSync(tmp, text, { mode: 0o600 });
		renameSync(tmp, file);
	} catch {
		throw new DiaryError('WRITE_FAILED', 'the entry could not be saved; try again');
	}
	return parse(date, text);
}

/** Every saved day in the diary folder, oldest first. Only YYYY-MM-DD.md files are read. */
export function listEntries(vaultDir: string): DiaryEntry[] {
	const dir = join(vaultDir, 'diary');
	if (!existsSync(dir)) return [];
	return readdirSync(dir)
		.filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f))
		.map((f) => f.slice(0, -3))
		.sort()
		.map((date) => loadEntry(vaultDir, date));
}
