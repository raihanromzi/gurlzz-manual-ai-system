import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyAuthenticationResponse } from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import { AUTH_FILE, ORIGIN, RP_ID } from '../../../../../lib/server/auth/config';
import { sessions } from '../../../../../lib/server/auth/sessions';
import { loadState } from '../../../../../lib/server/auth/passkey-state';
import { writeAuthState } from '../../../../../lib/server/auth/store';
import { setSessionCookie } from '../../../../../lib/server/auth/cookie';

export const POST: RequestHandler = async ({ request, cookies }) => {
	const body = (await request.json().catch(() => null)) as {
		challenge?: string;
		response?: { id?: unknown };
	} | null;
	if (!body || typeof body.challenge !== 'string' || typeof body.response?.id !== 'string') {
		error(400, 'Malformed request.');
	}
	if (!sessions.consumeChallenge(body.challenge)) error(401, 'Challenge expired or unknown.');

	const state = loadState();
	const stored = state.passkeys.find((p) => p.id === body.response?.id);
	if (!stored) error(401, 'Passkey not recognised.');

	let verification;
	try {
		verification = await verifyAuthenticationResponse({
			response: body.response as never,
			expectedChallenge: body.challenge,
			expectedOrigin: ORIGIN,
			expectedRPID: RP_ID,
			requireUserVerification: true,
			credential: {
				id: stored.id,
				publicKey: isoBase64URL.toBuffer(stored.publicKey, 'base64url'),
				counter: stored.counter,
				transports: stored.transports as never
			}
		});
	} catch {
		error(401, 'Passkey could not be verified.');
	}
	if (!verification.verified) error(401, 'Passkey not verified.');

	// A counter that does not move forward suggests a cloned authenticator. Reject it.
	const newCounter = verification.authenticationInfo.newCounter;
	if (newCounter !== 0 && newCounter <= stored.counter)
		error(401, 'Passkey counter did not advance.');

	writeAuthState(AUTH_FILE, {
		...state,
		passkeys: state.passkeys.map((p) => (p.id === stored.id ? { ...p, counter: newCounter } : p))
	});
	setSessionCookie(cookies, sessions.createSession());
	return json({ ok: true });
};
