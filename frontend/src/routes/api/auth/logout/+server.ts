import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { SESSION_COOKIE } from '../../../../lib/server/auth/config';
import { sessions } from '../../../../lib/server/auth/sessions';
import { clearSessionCookie } from '../../../../lib/server/auth/cookie';
import { dashboardAuth } from '../../../../lib/server/auth/better';

export const POST: RequestHandler = async ({ cookies, request }) => {
	sessions.deleteSession(cookies.get(SESSION_COOKIE));
	clearSessionCookie(cookies);
	// Also end the username and password session, if one is open.
	await dashboardAuth.api.signOut({ headers: request.headers }).catch(() => undefined);
	return json({ ok: true });
};
