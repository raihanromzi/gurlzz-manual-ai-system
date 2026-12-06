import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { generateAuthenticationOptions } from '@simplewebauthn/server';
import { RP_ID } from '../../../../../lib/server/auth/config';
import { sessions } from '../../../../../lib/server/auth/sessions';
import { loadState } from '../../../../../lib/server/auth/passkey-state';

export const POST: RequestHandler = async () => {
	const state = loadState();
	if (state.passkeys.length === 0) error(404, 'No passkey is registered yet.');
	const options = await generateAuthenticationOptions({
		rpID: RP_ID,
		userVerification: 'required',
		allowCredentials: state.passkeys.map((p) => ({ id: p.id, transports: p.transports as never }))
	});
	sessions.rememberChallenge(options.challenge);
	return json(options);
};
