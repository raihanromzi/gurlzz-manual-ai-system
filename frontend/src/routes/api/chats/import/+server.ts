import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { SESSION_COOKIE } from '../../../../lib/server/auth/config';
import { sessions } from '../../../../lib/server/auth/sessions';
import { ConsentError } from '../../../../lib/server/consent/consent';
import { CONSENT_FILE, TOMBSTONE_FILE, defaultPaths } from '../../../../lib/server/deletion/config';
import { importChatExport } from '../../../../lib/server/chats/import';
import { ImportError, MAX_UPLOAD_BYTES } from '../../../../lib/server/chats/parse';
import { markUpload } from '../../../../lib/server/reminders/settings';
import { REMINDER_FILE } from '../../../../lib/server/deletion/config';

/**
 * Imports one manually exported, text-only chat file. The body is the raw file.
 * Needs a session and active consent. Nothing from the upload's name is used.
 */
export const POST: RequestHandler = async ({ cookies, request }) => {
	if (!sessions.isValidSession(cookies.get(SESSION_COOKIE))) error(401, 'Sign in first.');
	const declared = Number(request.headers.get('content-length') ?? '0');
	if (declared > MAX_UPLOAD_BYTES) error(413, 'The file is larger than 5 MB.');
	const raw = Buffer.from(await request.arrayBuffer());
	const p = defaultPaths();
	try {
		const summary = await importChatExport({
			paths: {
				vaultDir: p.vaultDir,
				indexFile: p.chatIndexFile,
				tombstoneFile: TOMBSTONE_FILE,
				consentFile: CONSENT_FILE
			},
			raw,
			now: new Date()
		});
		markUpload(REMINDER_FILE, new Date());
		return json({ ok: true, ...summary });
	} catch (e) {
		if (e instanceof ConsentError) error(409, e.message);
		if (e instanceof ImportError) error(400, e.message);
		throw e;
	}
};
