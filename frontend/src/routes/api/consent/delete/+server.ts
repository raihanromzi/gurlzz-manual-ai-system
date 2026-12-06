import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { SESSION_COOKIE } from '../../../../lib/server/auth/config';
import { sessions } from '../../../../lib/server/auth/sessions';
import { ConsentError } from '../../../../lib/server/consent/consent';
import {
	CONSENT_FILE,
	TOMBSTONE_FILE,
	buildInventory
} from '../../../../lib/server/deletion/config';
import { deleteHerData } from '../../../../lib/server/deletion/service';

/**
 * Deletes her data for a full or partial scope. Needs a session and an explicit
 * `confirm: true`, so an accidental request cannot delete anything. The diary is never in scope.
 */
export const POST: RequestHandler = async ({ cookies, request }) => {
	if (!sessions.isValidSession(cookies.get(SESSION_COOKIE))) error(401, 'Sign in first.');
	const body = (await request.json().catch(() => null)) as {
		kind?: unknown;
		categories?: unknown;
		alsoStop?: unknown;
		confirm?: unknown;
	} | null;
	if (!body || body.confirm !== true) error(400, 'Confirm the deletion first.');
	if (body.kind !== 'full' && body.kind !== 'partial') error(400, 'Choose full or partial.');
	const categories = Array.isArray(body.categories)
		? body.categories.filter((c): c is string => typeof c === 'string')
		: undefined;
	try {
		const { report, consent } = await deleteHerData({
			request: { kind: body.kind, categories, alsoStop: body.alsoStop === true },
			consentFile: CONSENT_FILE,
			tombstonePath: TOMBSTONE_FILE,
			inventory: buildInventory(),
			now: new Date()
		});
		return json({ ok: true, report, consent });
	} catch (e) {
		if (e instanceof ConsentError) error(400, e.message);
		throw e;
	}
};
