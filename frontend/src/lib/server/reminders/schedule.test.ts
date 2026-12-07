import { describe, expect, it } from 'vitest';
import {
	diaryReminderDue,
	lastDiarySlot,
	lastExportSlot,
	EXPORT_TEXT,
	DIARY_TEXT
} from './schedule';

// Synthetic dates in the Mac's local time, as the module uses.
const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi);
const ANCHOR = at(2026, 12, 1);

describe('diary reminder', () => {
	it('is due after 21:00 with no entry for today, and not before', () => {
		expect(diaryReminderDue(at(2026, 12, 7, 20, 59), '')).toBe(false);
		expect(diaryReminderDue(at(2026, 12, 7, 21, 0), '')).toBe(true);
		expect(diaryReminderDue(at(2026, 12, 7, 23, 30), '   ')).toBe(true);
	});

	it('is not due once an entry is written', () => {
		expect(diaryReminderDue(at(2026, 12, 7, 22, 0), 'SYNTH-ENTRY')).toBe(false);
	});

	it('last slot is today 21:00 after it, yesterday 21:00 before it', () => {
		expect(lastDiarySlot(at(2026, 12, 7, 22))).toEqual(at(2026, 12, 7, 21));
		expect(lastDiarySlot(at(2026, 12, 7, 8))).toEqual(at(2026, 12, 6, 21));
	});
});

describe('export reminder slot', () => {
	it('is none before the first slot', () => {
		expect(lastExportSlot(at(2026, 12, 1, 9), ANCHOR)).toBeNull();
	});

	it('exactly at 10:00 on a slot day, the slot is that day (no earlier slot)', () => {
		expect(lastExportSlot(at(2026, 12, 15, 10, 0), ANCHOR)).toEqual(at(2026, 12, 15, 10));
	});

	it('just before 10:00 on a slot day, the previous slot is last', () => {
		expect(lastExportSlot(at(2026, 12, 15, 9, 59), ANCHOR)).toEqual(at(2026, 12, 1, 10));
	});

	it('between slots, the most recent one is last', () => {
		expect(lastExportSlot(at(2026, 12, 20, 12), ANCHOR)).toEqual(at(2026, 12, 15, 10));
	});

	it('texts are fixed and contain no personal content', () => {
		expect(DIARY_TEXT).not.toMatch(/\d/);
		expect(EXPORT_TEXT).toMatch(/text only/);
	});
});
