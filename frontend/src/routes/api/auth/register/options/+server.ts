import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { generateRegistrationOptions } from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import { RP_ID, RP_NAME, SESSION_COOKIE } from '../../../../../lib/server/auth/config';
import { sessions } from '../../../../../lib/server/auth/sessions';
import { loadState, setupTokenMatches } from '../../../../../lib/server/auth/passkey-state';
import { canAddPasskey } from '../../../../../lib/server/auth/store';

/** Registration needs the setup token (first two passkeys) or an open session (adding a replacement). */
export const POST: RequestHandler = async ({ request, cookies }) => {
	const body = (await request.json().catch(() => ({}))) as { setupToken?: unknown };
	const state = loadState();
	if (!canAddPasskey(state.passkeys.length)) error(409, 'The passkey limit is reached.');
	const authorized =
		sessions.isValidSession(cookies.get(SESSION_COOKIE)) || setupTokenMatches(body.setupToken);
	if (!authorized) error(401, 'Setup token or an active session is required.');

	const options = await generateRegistrationOptions({
		rpName: RP_NAME,
		rpID: RP_ID,
		userName: 'owner',
		userDisplayName: 'owner',
		userID: isoBase64URL.toBuffer(state.userId, 'base64url'),
		attestationType: 'none',
		excludeCredentials: state.passkeys.map((p) => ({
			id: p.id,
			transports: p.transports as never
		})),
		authenticatorSelection: { residentKey: 'required', userVerification: 'required' }
	});
	sessions.rememberChallenge(options.challenge);
	return json(options);
};
