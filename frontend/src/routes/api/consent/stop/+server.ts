import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { SESSION_COOKIE } from '../../../../lib/server/auth/config';
import { sessions } from '../../../../lib/server/auth/sessions';
import { CONSENT_FILE } from '../../../../lib/server/deletion/config';
import { stopCollection } from '../../../../lib/server/deletion/service';
import { ConsentError } from '../../../../lib/server/consent/consent';

/** Stops collection and analysis of her data. Nothing is deleted. Needs a session. */
export const POST: RequestHandler = async ({ cookies }) => {
	if (!sessions.isValidSession(cookies.get(SESSION_COOKIE))) error(401, 'Sign in first.');
	try {
		const state = await stopCollection(CONSENT_FILE, new Date());
		return json({ ok: true, consent: state });
	} catch (e) {
		if (e instanceof ConsentError) error(409, e.message);
		throw e;
	}
};
