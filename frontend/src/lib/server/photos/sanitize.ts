// Image checks for manual photo uploads (Task 12). Only JPEG and PNG are accepted: the type is
// read from the file's first bytes, never from the name or the declared type. Metadata that
// can carry location or device details (EXIF, XMP, text chunks, comments) is removed before
// the bytes are stored. The image pixels are kept as uploaded.
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

export class PhotoError extends Error {
	constructor(
		public code: string,
		message?: string
	) {
		super(message ?? code);
	}
}

export type PhotoType = 'jpeg' | 'png';

export function detectType(buf: Buffer): PhotoType {
	if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
	if (
		buf.length > 8 &&
		buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
	) {
		return 'png';
	}
	throw new PhotoError('UNSUPPORTED', 'only JPEG and PNG photos are accepted');
}

/** Drops every JPEG segment except the image headers (APP0, quantization, frame, Huffman, scan). */
function stripJpeg(buf: Buffer): Buffer {
	const out: Buffer[] = [buf.subarray(0, 2)];
	let i = 2;
	while (i < buf.length) {
		if (buf[i] !== 0xff) throw new PhotoError('BAD_IMAGE', 'JPEG structure is damaged');
		const marker = buf[i + 1];
		if (marker === 0xff) {
			i += 1; // fill byte
			continue;
		}
		if (marker === 0xd9) {
			out.push(buf.subarray(i, i + 2));
			return Buffer.concat(out);
		}
		if (marker === 0xda) {
			// Start of scan: the rest is entropy-coded data up to the end-of-image marker.
			out.push(buf.subarray(i));
			return Buffer.concat(out);
		}
		if (i + 4 > buf.length) throw new PhotoError('BAD_IMAGE', 'JPEG structure is damaged');
		const length = buf.readUInt16BE(i + 2);
		const segment = buf.subarray(i, i + 2 + length);
		const keep =
			marker === 0xe0 ||
			(marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) ||
			marker === 0xc4 ||
			marker === 0xdb ||
			marker === 0xdd;
		if (keep) out.push(segment);
		i += 2 + length;
	}
	throw new PhotoError('BAD_IMAGE', 'JPEG has no end marker');
}

const PNG_KEEP = new Set([
	'IHDR',
	'PLTE',
	'IDAT',
	'IEND',
	'tRNS',
	'gAMA',
	'cHRM',
	'sRGB',
	'pHYs',
	'sBIT'
]);

/** Keeps only the critical and display-related PNG chunks: no text, EXIF or time chunks. */
function stripPng(buf: Buffer): Buffer {
	const out: Buffer[] = [buf.subarray(0, 8)];
	let i = 8;
	while (i + 8 <= buf.length) {
		const length = buf.readUInt32BE(i);
		const type = buf.subarray(i + 4, i + 8).toString('latin1');
		const end = i + 12 + length;
		if (end > buf.length) throw new PhotoError('BAD_IMAGE', 'PNG structure is damaged');
		if (PNG_KEEP.has(type)) out.push(buf.subarray(i, end));
		i = end;
		if (type === 'IEND') return Buffer.concat(out);
	}
	throw new PhotoError('BAD_IMAGE', 'PNG has no end chunk');
}

export function sanitizePhoto(buf: Buffer): { bytes: Buffer; type: PhotoType } {
	if (buf.length === 0) throw new PhotoError('EMPTY');
	if (buf.length > MAX_PHOTO_BYTES)
		throw new PhotoError('TOO_LARGE', 'the photo is larger than 10 MB');
	const type = detectType(buf);
	const bytes = type === 'jpeg' ? stripJpeg(buf) : stripPng(buf);
	return { bytes, type };
}
