import { describe, expect, it } from 'vitest';
import { PhotoError, detectType, sanitizePhoto } from './sanitize';

// Synthetic images: tiny structures with a fake location string inside the metadata.
const SECRET = 'SYNTHETIC-GPS-51.5N';

function jpeg(withExif: boolean): Buffer {
	const parts: Buffer[] = [Buffer.from([0xff, 0xd8])];
	if (withExif) {
		const payload = Buffer.from(`Exif\0\0${SECRET}`, 'latin1');
		const len = Buffer.alloc(2);
		len.writeUInt16BE(payload.length + 2);
		parts.push(Buffer.from([0xff, 0xe1]), len, payload);
	}
	// APP0 (JFIF) kept
	parts.push(Buffer.from([0xff, 0xe0, 0x00, 0x04, 0x4a, 0x46]));
	// Start of frame (SOF0) with a 2-byte body, kept
	parts.push(Buffer.from([0xff, 0xc0, 0x00, 0x04, 0x08, 0x00]));
	// Start of scan with data and end-of-image
	parts.push(Buffer.from([0xff, 0xda, 0x00, 0x02, 0x11, 0x22, 0x33, 0xff, 0xd9]));
	return Buffer.concat(parts);
}

function chunk(type: string, data: Buffer): Buffer {
	const len = Buffer.alloc(4);
	len.writeUInt32BE(data.length);
	return Buffer.concat([len, Buffer.from(type, 'latin1'), data, Buffer.alloc(4)]);
}

function png(withText: boolean): Buffer {
	const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
	const parts = [sig, chunk('IHDR', Buffer.alloc(13))];
	if (withText)
		parts.push(
			chunk('tEXt', Buffer.from(`Location\0${SECRET}`, 'latin1')),
			chunk('eXIf', Buffer.from(SECRET))
		);
	parts.push(chunk('IDAT', Buffer.from([1, 2, 3])), chunk('IEND', Buffer.alloc(0)));
	return Buffer.concat(parts);
}

describe('photo type and metadata', () => {
	it('detects JPEG and PNG from the bytes, and refuses anything else', () => {
		expect(detectType(jpeg(false))).toBe('jpeg');
		expect(detectType(png(false))).toBe('png');
		expect(() => detectType(Buffer.from('GIF89a......'))).toThrow(PhotoError);
		expect(() => detectType(Buffer.from('<svg></svg>'))).toThrow(PhotoError);
	});

	it('removes EXIF from JPEG and keeps the image structure', () => {
		const input = jpeg(true);
		expect(input.includes(Buffer.from(SECRET))).toBe(true);
		const { bytes, type } = sanitizePhoto(input);
		expect(type).toBe('jpeg');
		expect(bytes.includes(Buffer.from(SECRET))).toBe(false);
		expect(bytes.includes(Buffer.from([0xff, 0xc0]))).toBe(true);
		expect(bytes.includes(Buffer.from([0xff, 0xda]))).toBe(true);
		expect(bytes.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]));
	});

	it('removes text and EXIF chunks from PNG and keeps the image chunks', () => {
		const { bytes, type } = sanitizePhoto(png(true));
		expect(type).toBe('png');
		expect(bytes.includes(Buffer.from(SECRET))).toBe(false);
		expect(bytes.includes(Buffer.from('IHDR'))).toBe(true);
		expect(bytes.includes(Buffer.from('IDAT'))).toBe(true);
		expect(bytes.subarray(-8, -4).toString('latin1')).toBe('IEND');
	});

	it('refuses an empty, oversized or truncated image', () => {
		expect(() => sanitizePhoto(Buffer.alloc(0))).toThrow(PhotoError);
		expect(() =>
			sanitizePhoto(
				Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(11 * 1024 * 1024)])
			)
		).toThrow(expect.objectContaining({ code: 'TOO_LARGE' }));
		expect(() => sanitizePhoto(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x20]))).toThrow(
			PhotoError
		);
	});
});
