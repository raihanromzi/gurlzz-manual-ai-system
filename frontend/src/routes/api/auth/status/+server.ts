import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { SESSION_COOKIE } from '../../../../lib/server/auth/config';
import { sessions } from '../../../../lib/server/auth/sessions';
import { loadState } from '../../../../lib/server/auth/passkey-state';
import { MAX_PASSKEYS } from '../../../../lib/server/auth/store';

export const GET: RequestHandler = ({ cookies }) =>
	json({
		passkeys: loadState().passkeys.length,
		maxPasskeys: MAX_PASSKEYS,
		authenticated: sessions.isValidSession(cookies.get(SESSION_COOKIE))
	});
