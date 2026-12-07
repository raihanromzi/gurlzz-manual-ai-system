import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { SESSION_COOKIE } from '../../../../lib/server/auth/config';
import { sessions } from '../../../../lib/server/auth/sessions';
import { defaultPaths } from '../../../../lib/server/deletion/config';
import { photoContentType, readPhoto } from '../../../../lib/server/photos/store';
import { PhotoError } from '../../../../lib/server/photos/sanitize';

/** Serves one stored photo. Needs a session. Never cached by a browser or proxy. */
export const GET: RequestHandler = ({ params, cookies }) => {
	if (!sessions.isValidSession(cookies.get(SESSION_COOKIE))) error(401, 'Sign in first.');
	try {
		const { bytes, type } = readPhoto(defaultPaths().vaultDir, params.id);
		return new Response(new Uint8Array(bytes), {
			headers: {
				'content-type': photoContentType(type),
				'cache-control': 'private, no-store',
				'x-content-type-options': 'nosniff'
			}
		});
	} catch (e) {
		if (e instanceof PhotoError) error(404, 'No such photo.');
		throw e;
	}
};
