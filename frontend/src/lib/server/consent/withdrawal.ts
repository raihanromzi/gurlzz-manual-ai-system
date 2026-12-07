// Which diary days fall in a withdrawal (stop) period. Pure: it reads the consent log only.
// Owner decision (2026-12-07): after consent is withdrawn, analysis skips diary days from the
// stop onward. The diary itself is not changed; a later agree ends the period.
import type { ConsentLogEntry } from './consent';

/** Local calendar day (YYYY-MM-DD, as the dashboard shows it) of an ISO time. */
export function localDay(iso: string): string {
	return new Date(iso).toLocaleDateString('en-CA');
}

/** Local day of the stop that starts the current withdrawal, or null when consent is not withdrawn. */
export function withdrawnFrom(log: readonly ConsentLogEntry[]): string | null {
	for (let i = log.length - 1; i >= 0; i--) {
		const entry = log[i];
		if (entry.event === 'agree') return null;
		if (entry.event === 'stop') return localDay(entry.at);
	}
	return null;
}

/** Diary dates (YYYY-MM-DD) that analysis must skip: those on or after the withdrawal day. */
export function withdrawnDates(
	log: readonly ConsentLogEntry[],
	dates: readonly string[]
): Set<string> {
	const from = withdrawnFrom(log);
	if (from === null) return new Set();
	return new Set(dates.filter((d) => d >= from));
}
