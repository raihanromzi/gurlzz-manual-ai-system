// Passkey credential store for the dashboard login. The owner keeps exactly two
// passkeys: the second one is the recovery method (architecture-check F-2).
// The file lives outside the repo and the vault and is written with mode 0600.
import { randomBytes } from 'node:crypto';
import {
	mkdirSync,
	readFileSync,
	renameSync,
	writeFileSync,
	existsSync,
	unlinkSync
} from 'node:fs';
import { dirname } from 'node:path';

export const MAX_PASSKEYS = 2;

export interface StoredPasskey {
	id: string; // base64url credential id
	publicKey: string; // base64url COSE public key
	counter: number;
	transports?: string[];
	label: string;
	createdAt: string; // ISO timestamp
}

export interface AuthState {
	userId: string; // base64url, stable for this install
	passkeys: StoredPasskey[];
}

export class AuthError extends Error {
	constructor(
		public code: 'LIMIT' | 'NOT_FOUND' | 'LAST_PASSKEY' | 'DUPLICATE',
		message: string
	) {
		super(message);
	}
}

/** A new passkey may be added only while fewer than MAX_PASSKEYS exist. */
export function canAddPasskey(count: number): boolean {
	return count < MAX_PASSKEYS;
}

/** A passkey may be removed only while at least one other remains. */
export function canRemovePasskey(count: number): boolean {
	return count > 1;
}

export function addPasskey(state: AuthState, passkey: StoredPasskey): AuthState {
	if (!canAddPasskey(state.passkeys.length)) {
		throw new AuthError('LIMIT', `at most ${MAX_PASSKEYS} passkeys are allowed`);
	}
	if (state.passkeys.some((p) => p.id === passkey.id)) {
		throw new AuthError('DUPLICATE', 'this passkey is already registered');
	}
	return { ...state, passkeys: [...state.passkeys, passkey] };
}

export function removePasskey(state: AuthState, id: string): AuthState {
	const found = state.passkeys.find((p) => p.id === id);
	if (!found) throw new AuthError('NOT_FOUND', 'no passkey with that id');
	if (!canRemovePasskey(state.passkeys.length)) {
		throw new AuthError('LAST_PASSKEY', 'the last passkey cannot be removed');
	}
	return { ...state, passkeys: state.passkeys.filter((p) => p.id !== id) };
}

export function newUserId(): string {
	return randomBytes(16).toString('base64url');
}

export function readAuthState(path: string): AuthState | null {
	if (!existsSync(path)) return null;
	return JSON.parse(readFileSync(path, 'utf8')) as AuthState;
}

/** Atomic write: temp file, then rename, so a crash never leaves a half-written store. */
export function writeAuthState(path: string, state: AuthState): void {
	mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
	const tmp = `${path}.tmp`;
	writeFileSync(tmp, JSON.stringify(state, null, 2), { mode: 0o600 });
	renameSync(tmp, path);
}

/** Setup token: created while fewer than MAX_PASSKEYS exist; deleted when the store is full. */
export function ensureSetupToken(path: string): string | null {
	if (existsSync(path)) return null;
	const token = randomBytes(24).toString('base64url');
	mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
	writeFileSync(path, token, { mode: 0o600 });
	return token;
}

export function readSetupToken(path: string): string | null {
	return existsSync(path) ? readFileSync(path, 'utf8').trim() : null;
}

export function deleteSetupToken(path: string): void {
	if (existsSync(path)) unlinkSync(path);
}
