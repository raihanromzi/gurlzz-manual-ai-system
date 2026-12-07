// Photo store and album index (Task 12). Files live in vault/photos/: <id>.jpg|png with the
// sanitized bytes, and <id>.json with the owner's date, place and caption. The id is the SHA-256
// of the sanitized bytes, so the same photo is stored once. Photos are never sent to a model.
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
import { assertCollectionAllowed } from '../consent/consent';
import { readConsent } from '../consent/store';
import { PhotoError, sanitizePhoto, type PhotoType } from './sanitize';

export const MAX_LOCATION = 120;
export const MAX_CAPTION = 300;
const ID = /^[a-f0-9]{64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EXT: Record<PhotoType, string> = { jpeg: 'jpg', png: 'png' };
const MIME: Record<PhotoType, string> = { jpeg: 'image/jpeg', png: 'image/png' };

export type PhotoMeta = {
	id: string;
	type: PhotoType;
	date: string;
	location: string;
	caption: string;
};

function dir(vault: string): string {
	return join(vault, 'photos');
}

function clean(text: unknown, max: number, field: string): string {
	if (typeof text !== 'string') throw new PhotoError('BAD_FIELD', `${field} must be text`);
	const value = text.trim();
	if (value.length > max)
		throw new PhotoError('BAD_FIELD', `${field} is longer than ${max} characters`);
	if (/[\u0000-\u001f\u007f]/.test(value))
		throw new PhotoError('BAD_FIELD', `${field} has control characters`);
	return value;
}

function realDate(date: unknown): string {
	if (typeof date !== 'string' || !DATE.test(date))
		throw new PhotoError('BAD_DATE', 'the date must be YYYY-MM-DD');
	const d = new Date(`${date}T00:00:00Z`);
	if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date) {
		throw new PhotoError('BAD_DATE', 'not a real calendar date');
	}
	return date;
}

function writeAtomic(file: string, data: Buffer | string): void {
	mkdirSync(dir(file.slice(0, file.lastIndexOf('/'))), { recursive: true });
	const tmp = `${file}.tmp`;
	writeFileSync(tmp, data, { mode: 0o600 });
	renameSync(tmp, file);
}

export function savePhoto(opts: {
	vault: string;
	consentFile: string;
	raw: Buffer;
	date: unknown;
	location: unknown;
	caption: unknown;
}): PhotoMeta {
	assertCollectionAllowed(readConsent(opts.consentFile).state);
	const meta = {
		date: realDate(opts.date),
		location: clean(opts.location ?? '', MAX_LOCATION, 'place'),
		caption: clean(opts.caption ?? '', MAX_CAPTION, 'caption')
	};
	const { bytes, type } = sanitizePhoto(opts.raw);
	const id = createHash('sha256').update(bytes).digest('hex');
	const file = join(dir(opts.vault), `${id}.${EXT[type]}`);
	const sidecar = join(dir(opts.vault), `${id}.json`);
	if (!existsSync(file)) writeAtomic(file, bytes);
	const record: PhotoMeta = { id, type, ...meta };
	writeAtomic(sidecar, JSON.stringify(record, null, 2));
	return record;
}

function parseMeta(text: string): PhotoMeta | null {
	try {
		const m = JSON.parse(text) as PhotoMeta;
		return ID.test(m.id) && (m.type === 'jpeg' || m.type === 'png') ? m : null;
	} catch {
		return null;
	}
}

/** Album index: every stored photo's date, place and caption, newest date first. */
export function listPhotos(vault: string): PhotoMeta[] {
	const folder = dir(vault);
	if (!existsSync(folder)) return [];
	return readdirSync(folder)
		.filter((f) => f.endsWith('.json'))
		.map((f) => parseMeta(readFileSync(join(folder, f), 'utf8')))
		.filter((m): m is PhotoMeta => m !== null)
		.sort((a, b) =>
			a.date === b.date ? a.location.localeCompare(b.location) : a.date < b.date ? 1 : -1
		);
}

export function readPhoto(vault: string, id: string): { bytes: Buffer; type: PhotoType } {
	if (!ID.test(id)) throw new PhotoError('NOT_FOUND', 'no such photo');
	const sidecar = join(dir(vault), `${id}.json`);
	const meta = existsSync(sidecar) ? parseMeta(readFileSync(sidecar, 'utf8')) : null;
	if (!meta) throw new PhotoError('NOT_FOUND', 'no such photo');
	const file = join(dir(vault), `${id}.${EXT[meta.type]}`);
	if (!existsSync(file)) throw new PhotoError('NOT_FOUND', 'no such photo');
	return { bytes: readFileSync(file), type: meta.type };
}

export function photoContentType(type: PhotoType): string {
	return MIME[type];
}
