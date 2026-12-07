// Diary metrics (Task 15, part 1: the owner's diary only). Pure functions, no I/O.
// Every number carries its sample size, its confidence, and the dates it comes from.
// Missing days are counted as missing, never as zero. Withdrawn dates are excluded before anything
// is computed. Thresholds below are a proposal for owner review (F-39).
import { FEELINGS, type Feeling } from '../../diary-feelings.js';

export type DiaryEntry = { date: string; mood: number | null; feelings: string[] };
export type Confidence = 'none' | 'low' | 'moderate' | 'adequate';

export const MIN_LOW = 3; // days with a mood score before any mean is shown
export const MIN_MODERATE = 14; // days with a mood score before "moderate"
export const MIN_ADEQUATE = 28; // days with a mood score before "adequate"

export class MetricError extends Error {}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function confidenceFor(moodDays: number): Confidence {
	if (moodDays < MIN_LOW) return moodDays === 0 ? 'none' : 'low';
	if (moodDays < MIN_MODERATE) return 'low';
	if (moodDays < MIN_ADEQUATE) return 'moderate';
	return 'adequate';
}

/** ISO week key such as 2026-W49, computed in UTC. */
export function isoWeek(date: string): string {
	const d = new Date(`${date}T00:00:00Z`);
	const day = d.getUTCDay() || 7; // Monday = 1 .. Sunday = 7
	d.setUTCDate(d.getUTCDate() + 4 - day); // the Thursday of this ISO week
	const year = d.getUTCFullYear();
	const jan1 = Date.UTC(year, 0, 1);
	const week = Math.ceil(((d.getTime() - jan1) / 86400000 + 1) / 7);
	return `${year}-W${String(week).padStart(2, '0')}`;
}

function validate(entry: DiaryEntry): void {
	if (!DATE.test(entry.date)) throw new MetricError(`bad date: ${entry.date}`);
	if (entry.mood !== null && !(Number.isInteger(entry.mood) && entry.mood >= 1 && entry.mood <= 5))
		throw new MetricError(`mood must be 1 to 5 or null on ${entry.date}`);
}

function dayRange(from: string, to: string): string[] {
	const out: string[] = [];
	for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 86400000) {
		out.push(new Date(t).toISOString().slice(0, 10));
	}
	return out;
}

export function diaryMetrics(entries: DiaryEntry[], withdrawn: ReadonlySet<string> = new Set()) {
	entries.forEach(validate);
	const kept = entries
		.filter((e) => !withdrawn.has(e.date))
		.sort((a, b) => (a.date < b.date ? -1 : 1));
	const withMood = kept.filter((e) => e.mood !== null) as (DiaryEntry & { mood: number })[];

	const period = kept.length ? { from: kept[0].date, to: kept[kept.length - 1].date } : null;
	const missingDays = period
		? dayRange(period.from, period.to).filter((d) => !kept.some((e) => e.date === d)).length
		: 0;

	const weeks = new Map<string, DiaryEntry[]>();
	for (const e of kept) weeks.set(isoWeek(e.date), [...(weeks.get(isoWeek(e.date)) ?? []), e]);
	const weekly = [...weeks.entries()].map(([week, list]) => {
		const scored = list.filter((e): e is DiaryEntry & { mood: number } => e.mood !== null);
		return {
			week,
			entries: list.length,
			moodDays: scored.length,
			meanMood: scored.length >= MIN_LOW ? round2(mean(scored.map((e) => e.mood))) : null,
			confidence: confidenceFor(scored.length),
			sourceDates: list.map((e) => e.date)
		};
	});

	const feelingCounts = new Map<Feeling, string[]>();
	for (const e of kept) {
		for (const f of e.feelings) {
			if (!(FEELINGS as readonly string[]).includes(f)) continue;
			feelingCounts.set(f as Feeling, [...(feelingCounts.get(f as Feeling) ?? []), e.date]);
		}
	}

	return {
		period,
		entries: kept.length,
		moodDays: withMood.length,
		missingDays,
		meanMood: withMood.length >= MIN_LOW ? round2(mean(withMood.map((e) => e.mood))) : null,
		confidence: confidenceFor(withMood.length),
		weekly,
		feelings: [...feelingCounts.entries()]
			.map(([feeling, dates]) => ({ feeling, days: dates.length, sourceDates: dates }))
			.sort((a, b) => b.days - a.days || a.feeling.localeCompare(b.feeling))
	};
}

function mean(xs: number[]): number {
	return xs.reduce((a, b) => a + b, 0) / xs.length;
}
function round2(x: number): number {
	return Math.round(x * 100) / 100;
}
