import type { PageServerLoad } from './$types';
import { loadState } from '../lib/server/auth/passkey-state';
import { DELETION_CATEGORIES } from '../lib/server/consent/consent';
import { readConsent } from '../lib/server/consent/store';
import { CONSENT_FILE, defaultPaths } from '../lib/server/deletion/config';
import { diaryMetrics } from '../lib/server/analysis/diary-metrics';
import { listReports } from '../lib/server/reports/list';
import { DIARY_TEXT, EXPORT_TEXT, diaryReminderDue } from '../lib/server/reminders/schedule';
import { exportReminderDue, readSettings } from '../lib/server/reminders/settings';
import { REMINDER_FILE } from '../lib/server/deletion/config';
import { listEntries, loadEntry } from '../lib/server/diary/diary';
import { listPhotos } from '../lib/server/photos/store';

export const load: PageServerLoad = () => {
	const passkeys = loadState().passkeys.map((p) => ({
		id: p.id,
		label: p.label,
		createdAt: p.createdAt
	}));
	const consent = readConsent(CONSENT_FILE).state;
	// Local calendar day, as the owner sees it on this Mac.
	const today = new Date().toLocaleDateString('en-CA');
	const diary = loadEntry(defaultPaths().vaultDir, today);
	const photos = listPhotos(defaultPaths().vaultDir);
	const vaultDir = defaultPaths().vaultDir;
	const metrics = diaryMetrics(
		listEntries(vaultDir).map((e) => ({ date: e.date, mood: e.mood, feelings: e.feelings }))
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
		categories: [...DELETION_CATEGORIES],
		diary,
		photos,
		metrics,
		reports,
		reminders,
		reminderSettings: { enabled: settings.enabled, anchor: settings.anchor }
	};
};
