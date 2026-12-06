import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { SESSION_COOKIE } from '../../../../lib/server/auth/config';
import { sessions } from '../../../../lib/server/auth/sessions';
import { loadState } from '../../../../lib/server/auth/passkey-state';

/** Lists registered passkeys for the signed-in owner. Public keys and counters are not returned. */
export const GET: RequestHandler = ({ cookies }) => {
	if (!sessions.isValidSession(cookies.get(SESSION_COOKIE))) error(401, 'Sign in first.');
	return json({
		passkeys: loadState().passkeys.map((p) => ({
			id: p.id,
			label: p.label,
			createdAt: p.createdAt,
			transports: p.transports ?? []
		}))
	});
};
