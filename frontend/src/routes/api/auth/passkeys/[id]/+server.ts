import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { AUTH_FILE, SESSION_COOKIE } from '../../../../../lib/server/auth/config';
import { sessions } from '../../../../../lib/server/auth/sessions';
import { loadState } from '../../../../../lib/server/auth/passkey-state';
import { AuthError, removePasskey, writeAuthState } from '../../../../../lib/server/auth/store';

/** Removes a lost or retired passkey. Needs a session, and never removes the last one. */
export const DELETE: RequestHandler = ({ params, cookies }) => {
	if (!sessions.isValidSession(cookies.get(SESSION_COOKIE))) error(401, 'Sign in first.');
	try {
		const next = removePasskey(loadState(), params.id);
		writeAuthState(AUTH_FILE, next);
		return json({ ok: true, passkeys: next.passkeys.length });
	} catch (e) {
		if (e instanceof AuthError && e.code === 'NOT_FOUND') error(404, e.message);
		if (e instanceof AuthError) error(409, e.message);
		throw e;
	}
};
