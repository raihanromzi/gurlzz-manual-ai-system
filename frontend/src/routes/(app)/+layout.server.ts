import type { LayoutServerLoad } from './$types';
import { loadState } from '../../lib/server/auth/passkey-state';
import { CONSENT_TEXT_VERSION, DELETION_CATEGORIES } from '../../lib/server/consent/consent';
import { readConsent } from '../../lib/server/consent/store';
import { withdrawnDates } from '../../lib/server/consent/withdrawal';
import { CONSENT_FILE, defaultPaths } from '../../lib/server/deletion/config';
import { diaryMetrics } from '../../lib/server/analysis/diary-metrics';
import { listReports } from '../../lib/server/reports/list';
import { DIARY_TEXT, EXPORT_TEXT, diaryReminderDue } from '../../lib/server/reminders/schedule';
import { exportReminderDue, readSettings } from '../../lib/server/reminders/settings';
import { REMINDER_FILE } from '../../lib/server/deletion/config';
import { listEntries, loadEntry } from '../../lib/server/diary/diary';
import { listPhotos } from '../../lib/server/photos/store';

export const load: LayoutServerLoad = () => {
	const passkeys = loadState().passkeys.map((p) => ({
		id: p.id,
		label: p.label,
		createdAt: p.createdAt
	}));
	const record = readConsent(CONSENT_FILE);
	const consent = record.state;
	// Local calendar day, as the owner sees it on this Mac.
	const today = new Date().toLocaleDateString('en-CA');
	const diary = loadEntry(defaultPaths().vaultDir, today);
	const photos = listPhotos(defaultPaths().vaultDir);
	const vaultDir = defaultPaths().vaultDir;
	const entries = listEntries(vaultDir);
	// Diary days from a withdrawal on are left out of the statistics; the diary itself is kept.
	const skipped = withdrawnDates(
		record.log,
		entries.map((e) => e.date)
	);
	const metrics = diaryMetrics(
		entries.map((e) => ({ date: e.date, mood: e.mood, feelings: e.feelings })),
		skipped
	);
	const reports = listReports(vaultDir);
	const now = new Date();
	const settings = readSettings(REMINDER_FILE);
	const reminders = [
		...(diaryReminderDue(now, diary.body) ? [DIARY_TEXT] : []),
		...(exportReminderDue(now, settings, consent.state === 'active') ? [EXPORT_TEXT] : [])
	];
	return {
		passkeys,
		consent,
		consentTextVersion: CONSENT_TEXT_VERSION,
		categories: [...DELETION_CATEGORIES],
		diary,
		photos,
		metrics,
		reports,
		reminders,
		reminderSettings: { enabled: settings.enabled, anchor: settings.anchor }
	};
};
