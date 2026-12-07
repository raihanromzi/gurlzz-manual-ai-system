import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { SESSION_COOKIE } from '../../../lib/server/auth/config';
import { sessions } from '../../../lib/server/auth/sessions';
import { ConsentError } from '../../../lib/server/consent/consent';
import { CONSENT_FILE, defaultPaths } from '../../../lib/server/deletion/config';
import { listPhotos, savePhoto } from '../../../lib/server/photos/store';
import { MAX_PHOTO_BYTES, PhotoError } from '../../../lib/server/photos/sanitize';

/** Album index (no image bytes). Needs a session. */
export const GET: RequestHandler = ({ cookies }) => {
	if (!sessions.isValidSession(cookies.get(SESSION_COOKIE))) error(401, 'Sign in first.');
	return json(listPhotos(defaultPaths().vaultDir));
};

/**
 * Stores one photo picked by hand. Multipart form: `photo` (file), `date` (YYYY-MM-DD),
 * `location` and `caption` (optional text). Needs a session and active consent.
 */
export const POST: RequestHandler = async ({ cookies, request }) => {
	if (!sessions.isValidSession(cookies.get(SESSION_COOKIE))) error(401, 'Sign in first.');
	const declared = Number(request.headers.get('content-length') ?? '0');
	if (declared > MAX_PHOTO_BYTES + 64 * 1024) error(413, 'The photo is larger than 10 MB.');

	let form: FormData;
	try {
		form = await request.formData();
	} catch {
		error(400, 'Send the photo as a multipart form.');
	}
	const file = form.get('photo');
	if (!(file instanceof File)) error(400, 'Choose a photo.');
	const text = (name: string) => {
		const value = form.get(name);
		return typeof value === 'string' ? value : '';
	};

	try {
		const raw = Buffer.from(await file.arrayBuffer());
		const meta = savePhoto({
			vault: defaultPaths().vaultDir,
			consentFile: CONSENT_FILE,
			raw,
			date: text('date'),
			location: text('location'),
			caption: text('caption')
		});
		return json(meta, { status: 201 });
	} catch (e) {
		if (e instanceof ConsentError) error(409, e.message);
		if (e instanceof PhotoError && e.code === 'TOO_LARGE') error(413, e.message);
		if (e instanceof PhotoError) error(400, e.message);
		throw e;
	}
};
