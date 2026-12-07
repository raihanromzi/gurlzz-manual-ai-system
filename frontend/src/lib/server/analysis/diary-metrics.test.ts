import { describe, expect, it } from 'vitest';
import { MetricError, confidenceFor, diaryMetrics, isoWeek } from './diary-metrics';

const e = (date: string, mood: number | null, feelings: string[] = []) => ({
	date,
	mood,
	feelings
});

describe('diary metrics', () => {
	it('shows no mean below the minimum, and marks the confidence', () => {
		const m = diaryMetrics([e('2026-12-01', 4), e('2026-12-02', 2)]);
		expect(m.meanMood).toBeNull();
		expect(m.confidence).toBe('low');
		expect(m.moodDays).toBe(2);
	});

	it('leaves missing days out of the mean and counts them as missing, not zero', () => {
		const m = diaryMetrics([
			e('2026-12-01', 4),
			e('2026-12-02', 4),
			e('2026-12-03', 4),
			e('2026-12-06', 1)
		]);
		expect(m.missingDays).toBe(2); // 12-04 and 12-05
		expect(m.meanMood).toBe(3.25);
		expect(m.period).toEqual({ from: '2026-12-01', to: '2026-12-06' });
	});

	it('counts an entry with no mood in entries but not in the mood mean', () => {
		const m = diaryMetrics([
			e('2026-12-01', null, ['calm']),
			e('2026-12-02', 5),
			e('2026-12-03', 5)
		]);
		expect(m.entries).toBe(3);
		expect(m.moodDays).toBe(2);
	});

	it('removes withdrawn dates before anything is computed', () => {
		const m = diaryMetrics(
			[e('2026-12-01', 1, ['sad']), e('2026-12-02', 5, ['calm']), e('2026-12-03', 5, ['calm'])],
			new Set(['2026-12-01'])
		);
		expect(m.entries).toBe(2);
		expect(m.feelings).toEqual([
			{ feeling: 'calm', days: 2, sourceDates: ['2026-12-02', '2026-12-03'] }
		]);
		expect(JSON.stringify(m)).not.toContain('2026-12-01');
	});

	it('gives each week its own sample and source dates', () => {
		const m = diaryMetrics([e('2026-12-07', 3), e('2026-12-08', 4), e('2026-12-14', 2)]);
		expect(m.weekly.map((w) => [w.week, w.entries, w.sourceDates])).toEqual([
			['2026-W50', 2, ['2026-12-07', '2026-12-08']],
			['2026-W51', 1, ['2026-12-14']]
		]);
	});

	it('uses ISO weeks across the year boundary', () => {
		expect(isoWeek('2026-12-31')).toBe('2026-W53');
		expect(isoWeek('2027-01-01')).toBe('2026-W53');
		expect(isoWeek('2027-01-04')).toBe('2027-W01');
	});

	it('rates confidence by the number of scored days', () => {
		expect(confidenceFor(0)).toBe('none');
		expect(confidenceFor(2)).toBe('low');
		expect(confidenceFor(14)).toBe('moderate');
		expect(confidenceFor(28)).toBe('adequate');
	});

	it('rejects a mood outside 1 to 5, a bad date, and reads only known feelings', () => {
		expect(() => diaryMetrics([e('2026-12-01', 6)])).toThrow(MetricError);
		expect(() => diaryMetrics([e('12/01/2026', 3)])).toThrow(MetricError);
		const m = diaryMetrics([e('2026-12-01', 3, ['calm', 'SYNTHETIC-NOT-A-FEELING'])]);
		expect(m.feelings.map((f) => f.feeling)).toEqual(['calm']);
	});
});
