import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { SESSION_COOKIE } from '../../../../lib/server/auth/config';
import { sessions } from '../../../../lib/server/auth/sessions';
import { REMINDER_FILE } from '../../../../lib/server/deletion/config';
import { SettingsError, saveSettings } from '../../../../lib/server/reminders/settings';

/** Saves the export reminder switch and anchor day. Needs a session. Holds no chat content. */
export const POST: RequestHandler = async ({ cookies, request }) => {
	if (!sessions.isValidSession(cookies.get(SESSION_COOKIE))) error(401, 'Sign in first.');
	const body = (await request.json().catch(() => null)) as {
		enabled?: unknown;
		anchor?: unknown;
	} | null;
	if (!body) error(400, 'Send the switch and the anchor date.');
	try {
		return json(saveSettings(REMINDER_FILE, { enabled: body.enabled, anchor: body.anchor }));
	} catch (e) {
		if (e instanceof SettingsError) error(400, e.message);
		throw e;
	}
};
