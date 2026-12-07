import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	exportReminderDue,
	markUpload,
	readSettings,
	saveSettings,
	SettingsError
} from './settings';

// Synthetic settings in a temp folder. Local dates, as the module uses.
let dir: string;
let file: string;
beforeEach(async () => {
	dir = await mkdtemp(path.join(tmpdir(), 'hermes-reminder-'));
	file = path.join(dir, 'reminder-settings.json');
});
afterEach(async () => {
	await rm(dir, { recursive: true, force: true });
});

const at = (y: number, mo: number, d: number, h = 0) => new Date(y, mo - 1, d, h);

describe('reminder settings', () => {
	it('is off by default', () => {
		expect(readSettings(file)).toEqual({ enabled: false, anchor: null, lastUploadAt: null });
	});

	it('refuses an enabled switch without an anchor, and a bad date', () => {
		expect(() => saveSettings(file, { enabled: true, anchor: null })).toThrow(SettingsError);
		expect(() => saveSettings(file, { enabled: true, anchor: '2026-02-30' })).toThrow(
			SettingsError
		);
		expect(() => saveSettings(file, { enabled: true, anchor: 'tomorrow' })).toThrow(SettingsError);
		expect(() => saveSettings(file, { enabled: 'yes', anchor: '2026-12-01' })).toThrow(
			SettingsError
		);
	});

	it('saves the switch and anchor and keeps the last upload time', () => {
		saveSettings(file, { enabled: true, anchor: '2026-12-01' });
		markUpload(file, at(2026, 12, 5, 9));
		saveSettings(file, { enabled: true, anchor: '2026-12-03' });
		const s = readSettings(file);
		expect(s.anchor).toBe('2026-12-03');
		expect(s.lastUploadAt).toBe(at(2026, 12, 5, 9).toISOString());
	});
});

describe('export reminder rule', () => {
	const on = { enabled: true, anchor: '2026-12-01', lastUploadAt: null };

	it('is never due without consent, with the switch off, or before the first slot', () => {
		expect(exportReminderDue(at(2026, 12, 15, 11), on, false)).toBe(false);
		expect(exportReminderDue(at(2026, 12, 15, 11), { ...on, enabled: false }, true)).toBe(false);
		expect(exportReminderDue(at(2026, 12, 1, 9), on, true)).toBe(false);
	});

	it('is due once a slot has come and no upload followed it', () => {
		expect(exportReminderDue(at(2026, 12, 15, 10), on, true)).toBe(true);
	});

	it('stops after an upload at or after the slot, and comes back for the next cycle', () => {
		const uploaded = { ...on, lastUploadAt: at(2026, 12, 15, 11).toISOString() };
		expect(exportReminderDue(at(2026, 12, 16, 9), uploaded, true)).toBe(false);
		expect(exportReminderDue(at(2026, 12, 29, 10), uploaded, true)).toBe(true);
	});

	it('an upload before the slot does not clear it', () => {
		const early = { ...on, lastUploadAt: at(2026, 12, 14, 20).toISOString() };
		expect(exportReminderDue(at(2026, 12, 15, 10), early, true)).toBe(true);
	});
});
