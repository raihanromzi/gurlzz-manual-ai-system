// Parser for text-only chat exports (Task 9). Imported text is untrusted data: it is parsed
// into fields and stored as text, never executed or rendered as markup.
// Supported: WhatsApp exports on Android ("12/06/2026, 10:30 - Name: text") and iOS
// ("[12/06/2026, 10:30:15] Name: text"). Anything else is counted as skipped.
import { createHash } from 'node:crypto';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_MESSAGES = 50_000;

export class ImportError extends Error {
	constructor(
		public code: string,
		message?: string
	) {
		super(message ?? code);
	}
}

export type ParsedMessage = {
	id: string; // sha256 of timestamp, sender and text: used for deduplication
	at: string; // timestamp as written in the export (no timezone guessing)
	sender: string;
	text: string;
	media: boolean; // attachments are never stored; only the fact that one was present
};

export type ParseResult = {
	messages: ParsedMessage[];
	skippedLines: number;
};

const ANDROID =
	/^(\d{1,2}\/\d{1,2}\/\d{2,4}, \d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?) - ([^:]{1,100}): (.*)$/;
const IOS =
	/^‎?\[(\d{1,2}\/\d{1,2}\/\d{2,4}, \d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?)\] ([^:]{1,100}): (.*)$/;
const MEDIA = /^(?:<attached: [^>]*>|<Media omitted>|‎?<Media omitted>|[\w ]+ omitted)$/;

export function messageId(at: string, sender: string, text: string): string {
	return createHash('sha256').update(`${at}\n${sender}\n${text}`).digest('hex');
}

/** Parses an export. Throws ImportError for input that is not text or is too large. */
export function parseExport(raw: Buffer): ParseResult {
	if (raw.length === 0) throw new ImportError('EMPTY');
	if (raw.length > MAX_UPLOAD_BYTES) throw new ImportError('TOO_LARGE');
	if (raw.includes(0)) throw new ImportError('NOT_TEXT', 'the file contains binary data');
	let text: string;
	try {
		text = new TextDecoder('utf-8', { fatal: true }).decode(raw);
	} catch {
		throw new ImportError('NOT_TEXT', 'the file is not UTF-8 text');
	}

	const messages: ParsedMessage[] = [];
	let skippedLines = 0;
	let current: ParsedMessage | null = null;
	const lines = text.replace(/\r\n?/g, '\n').split('\n');

	for (const line of lines) {
		const match = line.match(ANDROID) ?? line.match(IOS);
		if (match) {
			const [, at, sender, body] = match;
			const media = MEDIA.test(body.trim()) || /<Media omitted>/.test(body);
			current = {
				id: messageId(at, sender, media ? '' : body),
				at,
				sender,
				text: media ? '' : body,
				media
			};
			messages.push(current);
			if (messages.length > MAX_MESSAGES) throw new ImportError('TOO_MANY_MESSAGES');
		} else if (current && !current.media && line.length > 0) {
			// A continuation line of a multi-line message.
			current.text += `\n${line}`;
			current.id = messageId(current.at, current.sender, current.text);
		} else if (line.trim().length > 0) {
			skippedLines += 1; // system lines and anything before the first message
		}
	}

	if (messages.length === 0)
		throw new ImportError('NO_MESSAGES', 'no messages in a supported format');
	return { messages, skippedLines };
}
