import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	AuthError,
	MAX_PASSKEYS,
	addPasskey,
	canAddPasskey,
	canRemovePasskey,
	deleteSetupToken,
	ensureSetupToken,
	readAuthState,
	readSetupToken,
	removePasskey,
	writeAuthState,
	type AuthState,
	type StoredPasskey
} from './store';
import { createSessionStore, SESSION_TTL_MS, CHALLENGE_TTL_MS } from './sessions';

// Synthetic passkeys only: no real credential ids or keys.
const pk = (id: string): StoredPasskey => ({
	id,
	publicKey: `key-${id}`,
	counter: 0,
	label: `Synthetic ${id}`,
	createdAt: '2026-12-06T00:00:00.000Z'
});
const empty: AuthState = { userId: 'user-synthetic', passkeys: [] };

describe('passkey count rules', () => {
	it('allows adding only while fewer than the maximum exist', () => {
		expect(MAX_PASSKEYS).toBe(2);
		expect(canAddPasskey(0)).toBe(true);
		expect(canAddPasskey(1)).toBe(true);
		expect(canAddPasskey(2)).toBe(false);
	});

	it('never removes the last passkey', () => {
		expect(canRemovePasskey(1)).toBe(false);
		expect(canRemovePasskey(2)).toBe(true);
	});
});

describe('addPasskey and removePasskey', () => {
	it('adds up to two and refuses a third', () => {
		const one = addPasskey(empty, pk('a'));
		const two = addPasskey(one, pk('b'));
		expect(two.passkeys.map((p) => p.id)).toEqual(['a', 'b']);
		expect(() => addPasskey(two, pk('c'))).toThrow(AuthError);
	});

	it('refuses a duplicate credential id', () => {
		const one = addPasskey(empty, pk('a'));
		expect(() => addPasskey(one, pk('a'))).toThrow(/already registered/);
	});

	it('removes a lost passkey while another remains (replacement flow)', () => {
		const two = addPasskey(addPasskey(empty, pk('lost')), pk('kept'));
		const after = removePasskey(two, 'lost');
		expect(after.passkeys.map((p) => p.id)).toEqual(['kept']);
		// With one left, a replacement can be added again.
		expect(addPasskey(after, pk('new')).passkeys).toHaveLength(2);
	});

	it('refuses to remove the last passkey', () => {
		const one = addPasskey(empty, pk('only'));
		expect(() => removePasskey(one, 'only')).toThrow(/last passkey/);
	});

	it('reports an unknown id as not found', () => {
		const one = addPasskey(empty, pk('a'));
		try {
			removePasskey(one, 'missing');
			throw new Error('expected a throw');
		} catch (e) {
			expect((e as AuthError).code).toBe('NOT_FOUND');
		}
	});
});

describe('store file', () => {
	let dir: string;
	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), 'hermes-auth-'));
	});
	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it('round-trips the state and writes it with mode 0600', () => {
		const path = join(dir, 'secrets', 'dashboard-auth.json');
		const state = addPasskey(empty, pk('a'));
		writeAuthState(path, state);
		expect(readAuthState(path)).toEqual(state);
		expect(statSync(path).mode & 0o777).toBe(0o600);
	});

	it('returns null when no store exists yet', () => {
		expect(readAuthState(join(dir, 'missing.json'))).toBeNull();
	});

	it('creates one setup token, reads it back, and deletes it', () => {
		const path = join(dir, 'dashboard-setup-token');
		const token = ensureSetupToken(path);
		expect(token).toBeTruthy();
		expect(statSync(path).mode & 0o777).toBe(0o600);
		expect(ensureSetupToken(path)).toBeNull(); // not created twice
		expect(readSetupToken(path)).toBe(token);
		deleteSetupToken(path);
		expect(readSetupToken(path)).toBeNull();
	});

	it('never writes the state file in a readable form before rename (no partial file left)', () => {
		const path = join(dir, 'dashboard-auth.json');
		writeAuthState(path, empty);
		expect(() => readFileSync(`${path}.tmp`)).toThrow();
	});
});

describe('sessions and challenges', () => {
	it('keeps a session until it expires, then rejects it', () => {
		let now = 1_000;
		const store = createSessionStore(() => now);
		const token = store.createSession();
		expect(store.isValidSession(token)).toBe(true);
		now += SESSION_TTL_MS;
		expect(store.isValidSession(token)).toBe(false);
	});

	it('rejects an unknown or missing session token', () => {
		const store = createSessionStore();
		expect(store.isValidSession(undefined)).toBe(false);
		expect(store.isValidSession('not-issued')).toBe(false);
	});

	it('deletes a session on logout', () => {
		const store = createSessionStore();
		const token = store.createSession();
		store.deleteSession(token);
		expect(store.isValidSession(token)).toBe(false);
	});

	it('uses each challenge once', () => {
		const store = createSessionStore();
		store.rememberChallenge('challenge-synthetic-1');
		expect(store.consumeChallenge('challenge-synthetic-1')).toBe(true);
		expect(store.consumeChallenge('challenge-synthetic-1')).toBe(false);
	});

	it('rejects a challenge after its time limit', () => {
		let now = 0;
		const store = createSessionStore(() => now);
		store.rememberChallenge('challenge-synthetic-2');
		now += CHALLENGE_TTL_MS;
		expect(store.consumeChallenge('challenge-synthetic-2')).toBe(false);
	});
});
