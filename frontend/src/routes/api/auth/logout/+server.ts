import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { SESSION_COOKIE } from '../../../../lib/server/auth/config';
import { sessions } from '../../../../lib/server/auth/sessions';
import { clearSessionCookie } from '../../../../lib/server/auth/cookie';

export const POST: RequestHandler = ({ cookies }) => {
	sessions.deleteSession(cookies.get(SESSION_COOKIE));
	clearSessionCookie(cookies);
	return json({ ok: true });
};
