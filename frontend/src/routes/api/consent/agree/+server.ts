import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { SESSION_COOKIE } from '../../../../lib/server/auth/config';
import { sessions } from '../../../../lib/server/auth/sessions';
import { CONSENT_FILE } from '../../../../lib/server/deletion/config';
import { agreeCollection } from '../../../../lib/server/deletion/service';
import { ConsentError } from '../../../../lib/server/consent/consent';

/** Records her agreement to the consent text version. Needs a session; the owner signs in. */
export const POST: RequestHandler = async ({ cookies, request }) => {
	if (!sessions.isValidSession(cookies.get(SESSION_COOKIE))) error(401, 'Sign in first.');
	const body = (await request.json().catch(() => null)) as { version?: unknown } | null;
	if (typeof body?.version !== 'string') error(400, 'Send the consent text version.');
	try {
		const state = await agreeCollection(CONSENT_FILE, body.version, new Date());
		return json({ ok: true, consent: state });
	} catch (e) {
		if (e instanceof ConsentError) error(409, e.message);
		throw e;
	}
};
