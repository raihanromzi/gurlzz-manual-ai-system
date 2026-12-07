// Export reminder settings (Task 17, F-55). Holds only a switch, an anchor day and the last upload time:
// no chat text, no names. Stored next to the consent file, outside the vault.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { lastExportSlot } from './schedule';

export type ReminderSettings = {
	enabled: boolean;
	anchor: string | null; // YYYY-MM-DD: the first export day of the 14-day cycle
	lastUploadAt: string | null; // ISO time of the last successful chat import
};

export const DEFAULT_SETTINGS: ReminderSettings = {
	enabled: false,
	anchor: null,
	lastUploadAt: null
};
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

export class SettingsError extends Error {}

export function parseDay(day: string): Date {
	const m = DAY.exec(day);
	if (!m) throw new SettingsError('the anchor must be a date (YYYY-MM-DD)');
	const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
	const date = new Date(y, mo - 1, d);
	if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) {
		throw new SettingsError('the anchor is not a real date');
	}
	return date;
}

export function readSettings(file: string): ReminderSettings {
	if (!existsSync(file)) return { ...DEFAULT_SETTINGS };
	const raw = JSON.parse(readFileSync(file, 'utf8')) as Partial<ReminderSettings>;
	return {
		enabled: raw.enabled === true,
		anchor: typeof raw.anchor === 'string' ? raw.anchor : null,
		lastUploadAt: typeof raw.lastUploadAt === 'string' ? raw.lastUploadAt : null
	};
}

function write(file: string, s: ReminderSettings): void {
	mkdirSync(dirname(file), { recursive: true });
	const tmp = `${file}.tmp`;
	writeFileSync(tmp, JSON.stringify(s), { mode: 0o600 });
	renameSync(tmp, file);
}

/** Sets the switch and anchor. An enabled switch needs an anchor. Keeps the last upload time. */
export function saveSettings(
	file: string,
	input: { enabled: unknown; anchor: unknown }
): ReminderSettings {
	if (typeof input.enabled !== 'boolean') throw new SettingsError('enabled must be true or false');
	const anchor = input.anchor === null || input.anchor === '' ? null : String(input.anchor);
	if (anchor !== null) parseDay(anchor);
	if (input.enabled && anchor === null)
		throw new SettingsError('set the anchor date before turning the reminder on');
	const next = { ...readSettings(file), enabled: input.enabled, anchor };
	write(file, next);
	return next;
}

/** Records a successful chat import, so the export reminder stops for this cycle. */
export function markUpload(file: string, at: Date): void {
	write(file, { ...readSettings(file), lastUploadAt: at.toISOString() });
}

/**
 * The export reminder is due when consent is active, the switch is on, a slot has come, and no
 * chat was uploaded at or after that slot. Pure: the caller passes `now`.
 */
export function exportReminderDue(now: Date, s: ReminderSettings, consentActive: boolean): boolean {
	if (!consentActive || !s.enabled || s.anchor === null) return false;
	const slot = lastExportSlot(now, parseDay(s.anchor));
	if (slot === null) return false;
	return !(s.lastUploadAt !== null && new Date(s.lastUploadAt) >= slot);
}
