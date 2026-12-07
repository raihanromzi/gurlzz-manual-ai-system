import { describe, expect, it } from 'vitest';
import { withdrawnDates, withdrawnFrom, localDay } from './withdrawal';
import type { ConsentLogEntry } from './consent';

// Synthetic log times. Local day is taken from the machine's zone, so use noon UTC.
const agree: ConsentLogEntry = { at: '2026-12-01T12:00:00.000Z', event: 'agree', version: 'v1' };
const stop: ConsentLogEntry = { at: '2026-12-05T12:00:00.000Z', event: 'stop' };
const reagree: ConsentLogEntry = { at: '2026-12-08T12:00:00.000Z', event: 'agree', version: 'v1' };
const dates = ['2026-12-03', '2026-12-05', '2026-12-06', '2026-12-09'];

describe('withdrawal period for diary analysis', () => {
	it('is empty while consent has not been withdrawn', () => {
		expect(withdrawnFrom([agree])).toBeNull();
		expect(withdrawnDates([agree], dates).size).toBe(0);
		expect(withdrawnDates([], dates).size).toBe(0);
	});

	it('skips diary days on or after the stop, and keeps earlier days', () => {
		const skipped = withdrawnDates([agree, stop], dates);
		expect(skipped).toEqual(new Set([localDay(stop.at), '2026-12-06', '2026-12-09']));
		expect(skipped.has('2026-12-03')).toBe(false);
	});

	it('ends when consent is agreed again', () => {
		expect(withdrawnFrom([agree, stop, reagree])).toBeNull();
		expect(withdrawnDates([agree, stop, reagree], dates).size).toBe(0);
	});

	it('starts again at a second stop', () => {
		const log = [agree, stop, reagree, { at: '2026-12-10T12:00:00.000Z', event: 'stop' as const }];
		expect(withdrawnFrom(log)).toBe(localDay('2026-12-10T12:00:00.000Z'));
	});
});
