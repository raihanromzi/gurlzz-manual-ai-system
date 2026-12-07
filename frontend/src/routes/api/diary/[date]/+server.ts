import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { SESSION_COOKIE } from '../../../../lib/server/auth/config';
import { sessions } from '../../../../lib/server/auth/sessions';
import { defaultPaths } from '../../../../lib/server/deletion/config';
import { DiaryError, loadEntry, saveEntry } from '../../../../lib/server/diary/diary';

/** Reads and saves one day's diary entry. Needs a session. Never touches chat data. */
export const GET: RequestHandler = ({ params, cookies }) => {
	if (!sessions.isValidSession(cookies.get(SESSION_COOKIE))) error(401, 'Sign in first.');
	try {
		return json(loadEntry(defaultPaths().vaultDir, params.date));
	} catch (e) {
		if (e instanceof DiaryError) error(400, e.message);
		throw e;
	}
};

export const PUT: RequestHandler = async ({ params, cookies, request }) => {
	if (!sessions.isValidSession(cookies.get(SESSION_COOKIE))) error(401, 'Sign in first.');
	const body = (await request.json().catch(() => null)) as {
		mood?: unknown;
		feelings?: unknown;
		body?: unknown;
		version?: unknown;
	} | null;
	if (!body || typeof body.body !== 'string' || typeof body.version !== 'string') {
		error(400, 'Send the entry text and the version you read.');
	}
	const feelings = Array.isArray(body.feelings)
		? body.feelings.filter((f): f is string => typeof f === 'string')
		: [];
	const mood = body.mood === null || body.mood === undefined ? null : Number(body.mood);
	try {
		const entry = saveEntry(
			defaultPaths().vaultDir,
			params.date,
			{ mood, feelings, body: body.body },
			body.version
		);
		return json(entry);
	} catch (e) {
		if (e instanceof DiaryError && e.code === 'CONFLICT') error(409, e.message);
		if (e instanceof DiaryError && e.code === 'WRITE_FAILED') error(500, e.message);
		if (e instanceof DiaryError) error(400, e.message);
		throw e;
	}
};
