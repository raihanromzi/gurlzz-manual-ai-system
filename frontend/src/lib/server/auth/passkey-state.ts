import { randomBytes } from 'node:crypto';
import { AUTH_FILE, SETUP_TOKEN_FILE } from './config';
import {
	type AuthState,
	MAX_PASSKEYS,
	ensureSetupToken,
	readAuthState,
	readSetupToken
} from './store';

/** Current passkey state; a fresh install has no passkeys yet. */
export function loadState(): AuthState {
	return (
		readAuthState(AUTH_FILE) ?? { userId: randomBytes(16).toString('base64url'), passkeys: [] }
	);
}

/** Compares the setup token in constant time, so a wrong guess gives no timing hint. */
export function setupTokenMatches(given: unknown): boolean {
	const expected = readSetupToken(SETUP_TOKEN_FILE);
	// Trim pasted whitespace, which is the usual cause of a mismatch.
	const candidate = typeof given === 'string' ? given.trim() : '';
	if (!expected || candidate.length !== expected.length) return false;
	let diff = 0;
	for (let i = 0; i < expected.length; i++)
		diff |= expected.charCodeAt(i) ^ candidate.charCodeAt(i);
	return diff === 0;
}

/** Create the one-time setup token file while the store is not full. Logs the path, never the token. */
export function prepareSetup(): void {
	if (loadState().passkeys.length >= MAX_PASSKEYS) return;
	if (ensureSetupToken(SETUP_TOKEN_FILE) !== null) {
		console.log(
			`[auth] Setup token written to ${SETUP_TOKEN_FILE} (mode 600). It is deleted after two passkeys are registered.`
		);
	}
}
