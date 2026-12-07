import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConsentError } from '../consent/consent';
import { applyConsentEvent } from '../consent/store';
import { listPhotos, readPhoto, savePhoto } from './store';
import { PhotoError } from './sanitize';

// Synthetic JPEG: an APP1 (EXIF) segment with a fake location, then SOF, SOS and EOI.
const SECRET = 'SYNTHETIC-GPS-LOCATION';
function jpeg(tag: string): Buffer {
	const exif = Buffer.from(`Exif\0\0${SECRET}`, 'latin1');
	const app1 = Buffer.concat([Buffer.from([0xff, 0xe1, 0, exif.length + 2]), exif]);
	const sof = Buffer.from([0xff, 0xc0, 0x00, 0x08, 0x08, 0x00, 0x10, 0x00, 0x10, 0x01]);
	const sos = Buffer.from([0xff, 0xda, 0x00, 0x02]);
	return Buffer.concat([
		Buffer.from([0xff, 0xd8]),
		app1,
		sof,
		sos,
		Buffer.from(tag, 'latin1'),
		Buffer.from([0xff, 0xd9])
	]);
}

let root: string;
let vault: string;
let consentFile: string;
const now = new Date('2026-12-07T00:00:00Z');

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'hermes-photos-'));
	vault = path.join(root, 'vault');
	consentFile = path.join(root, 'consent.json');
	applyConsentEvent(consentFile, { type: 'agree', version: 'v1' }, now);
});
afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

const base = { date: '2026-12-06', location: 'SYNTHETIC-CAFE', caption: 'SYNTHETIC-CAPTION' };

describe('photo save and album', () => {
	it('stores the sanitized bytes once, indexes the metadata, and lists it', () => {
		const first = savePhoto({ vault, consentFile, raw: jpeg('A'), ...base });
		const again = savePhoto({ vault, consentFile, raw: jpeg('A'), ...base });
		expect(again.id).toBe(first.id);
		expect(listPhotos(vault)).toEqual([first]);
		expect(first).toMatchObject({ type: 'jpeg', date: '2026-12-06', location: 'SYNTHETIC-CAFE' });
	});

	it('keeps no location metadata from the upload in the stored file', () => {
		const meta = savePhoto({ vault, consentFile, raw: jpeg('B'), ...base });
		const { bytes } = readPhoto(vault, meta.id);
		expect(bytes.includes(Buffer.from(SECRET, 'latin1'))).toBe(false);
	});

	it('orders the album newest date first, then by place', () => {
		savePhoto({ vault, consentFile, raw: jpeg('C'), ...base, date: '2026-11-01', location: 'B' });
		savePhoto({ vault, consentFile, raw: jpeg('D'), ...base, date: '2026-12-06', location: 'Z' });
		savePhoto({ vault, consentFile, raw: jpeg('E'), ...base, date: '2026-12-06', location: 'A' });
		expect(listPhotos(vault).map((p) => `${p.date} ${p.location}`)).toEqual([
			'2026-12-06 A',
			'2026-12-06 Z',
			'2026-11-01 B'
		]);
	});

	it('refuses bad dates, control characters and long fields', () => {
		expect(() =>
			savePhoto({ vault, consentFile, raw: jpeg('F'), ...base, date: '2026-02-30' })
		).toThrow(PhotoError);
		expect(() =>
			savePhoto({ vault, consentFile, raw: jpeg('G'), ...base, location: 'a\u0007b' })
		).toThrow(PhotoError);
		expect(() =>
			savePhoto({ vault, consentFile, raw: jpeg('H'), ...base, caption: 'x'.repeat(301) })
		).toThrow(PhotoError);
	});

	it('refuses a non-image', () => {
		expect(() => savePhoto({ vault, consentFile, raw: Buffer.from('<svg/>'), ...base })).toThrow(
			PhotoError
		);
	});

	it('refuses to save while consent is not active, and writes nothing', () => {
		applyConsentEvent(consentFile, { type: 'stop' }, now);
		expect(() => savePhoto({ vault, consentFile, raw: jpeg('I'), ...base })).toThrow(ConsentError);
		expect(listPhotos(vault)).toEqual([]);
	});

	it('skips index files that are not valid photo records', async () => {
		savePhoto({ vault, consentFile, raw: jpeg('J'), ...base });
		await mkdir(path.join(vault, 'photos'), { recursive: true });
		await writeFile(path.join(vault, 'photos', 'not-an-id.json'), '{"id":"../../etc"}');
		expect(listPhotos(vault)).toHaveLength(1);
	});

	it('serves only ids with a valid format that exist in the index', () => {
		expect(() => readPhoto(vault, '../../etc/passwd')).toThrow(PhotoError);
		expect(() => readPhoto(vault, 'a'.repeat(64))).toThrow();
	});
});
