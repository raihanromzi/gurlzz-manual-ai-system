import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyRegistrationResponse } from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import {
	AUTH_FILE,
	ORIGIN,
	RP_ID,
	SETUP_TOKEN_FILE,
	SESSION_COOKIE
} from '../../../../../lib/server/auth/config';
import { sessions } from '../../../../../lib/server/auth/sessions';
import { loadState, setupTokenMatches } from '../../../../../lib/server/auth/passkey-state';
import {
	AuthError,
	MAX_PASSKEYS,
	addPasskey,
	canAddPasskey,
	deleteSetupToken,
	writeAuthState
} from '../../../../../lib/server/auth/store';
import { setSessionCookie } from '../../../../../lib/server/auth/cookie';

export const POST: RequestHandler = async ({ request, cookies }) => {
	const body = (await request.json().catch(() => null)) as {
		challenge?: string;
		response?: unknown;
		setupToken?: unknown;
		label?: unknown;
	} | null;
	if (!body || typeof body.challenge !== 'string') error(400, 'Malformed request.');
	if (!sessions.consumeChallenge(body.challenge)) error(401, 'Challenge expired or unknown.');

	const state = loadState();
	if (!canAddPasskey(state.passkeys.length)) error(409, 'The passkey limit is reached.');
	const authorized =
		sessions.isValidSession(cookies.get(SESSION_COOKIE)) || setupTokenMatches(body.setupToken);
	if (!authorized) error(401, 'Setup token or an active session is required.');

	let verification;
	try {
		verification = await verifyRegistrationResponse({
			response: body.response as never,
			expectedChallenge: body.challenge,
			expectedOrigin: ORIGIN,
			expectedRPID: RP_ID,
			requireUserVerification: true
		});
	} catch {
		error(400, 'Passkey could not be verified.');
	}
	if (!verification.verified || !verification.registrationInfo) error(400, 'Passkey not verified.');

	const cred = verification.registrationInfo.credential;
	const label =
		typeof body.label === 'string' && body.label.trim()
			? body.label.trim().slice(0, 40)
			: `Passkey ${state.passkeys.length + 1}`;
	let next;
	try {
		next = addPasskey(state, {
			id: cred.id,
			publicKey: isoBase64URL.fromBuffer(cred.publicKey),
			counter: cred.counter,
			transports: cred.transports,
			label,
			createdAt: new Date().toISOString()
		});
	} catch (e) {
		if (e instanceof AuthError) error(409, e.message);
		throw e;
	}
	writeAuthState(AUTH_FILE, next);
	if (next.passkeys.length >= MAX_PASSKEYS) deleteSetupToken(SETUP_TOKEN_FILE);
	setSessionCookie(cookies, sessions.createSession());
	return json({ ok: true, passkeys: next.passkeys.length });
};
