// Dashboard reminders (Task 17, F-44, F-54). Mechanism: the dashboard only (owner decision, 2026-12-06).
// Times are the Mac's local time. Pure functions: the caller passes `now`.
export const DIARY_HOUR = 21;
export const EXPORT_HOUR = 10;
export const EXPORT_PERIOD_DAYS = 14;
export const DIARY_TEXT = "Diary: take two minutes to write today's entry.";
export const EXPORT_TEXT =
	'Export: time to export her chat by hand (text only) and upload it in the dashboard.';

const dayOnly = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());

/** The most recent 21:00 at or before `now`. */
export function lastDiarySlot(now: Date): Date {
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), DIARY_HOUR);
	return today <= now
		? today
		: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, DIARY_HOUR);
}

/**
 * The most recent export slot (every 14 days from `anchor`, at 10:00) at or before `now`,
 * or null if none has come yet. A slot equal to `now` is due.
 */
export function lastExportSlot(now: Date, anchor: Date): Date | null {
	const days = Math.round((dayOnly(now) - dayOnly(anchor)) / 86_400_000);
	if (days < 0) return null;
	const periods = Math.floor(days / EXPORT_PERIOD_DAYS);
	const y = anchor.getFullYear();
	const m = anchor.getMonth();
	const d = anchor.getDate();
	let slot = new Date(y, m, d + periods * EXPORT_PERIOD_DAYS, EXPORT_HOUR);
	if (slot > now) {
		if (periods === 0) return null;
		slot = new Date(y, m, d + (periods - 1) * EXPORT_PERIOD_DAYS, EXPORT_HOUR);
	}
	return slot;
}

/**
 * Diary reminder: after 21:00 today and no entry for today yet. Entry state is the only state
 * needed, so nothing is stored and nothing can be sent twice.
 */
export function diaryReminderDue(now: Date, todayBody: string): boolean {
	return now.getHours() >= DIARY_HOUR && todayBody.trim() === '';
}
