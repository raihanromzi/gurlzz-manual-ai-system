// In-memory sessions and WebAuthn challenges. A restart signs the owner out, which is acceptable
// for a localhost dashboard. Tokens are random; only their SHA-256 hash is kept.
import { createHash, randomBytes } from 'node:crypto';

export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
export const CHALLENGE_TTL_MS = 5 * 60 * 1000;

type Clock = () => number;

const hash = (value: string) => createHash('sha256').update(value).digest('base64url');

export function createSessionStore(now: Clock = Date.now) {
	const sessions = new Map<string, number>(); // hash -> expiry
	const challenges = new Map<string, number>(); // challenge -> expiry

	return {
		createSession(): string {
			const token = randomBytes(32).toString('base64url');
			sessions.set(hash(token), now() + SESSION_TTL_MS);
			return token;
		},
		isValidSession(token: string | undefined): boolean {
			if (!token) return false;
			const key = hash(token);
			const expiry = sessions.get(key);
			if (expiry === undefined) return false;
			if (expiry <= now()) {
				sessions.delete(key);
				return false;
			}
			return true;
		},
		deleteSession(token: string | undefined): void {
			if (token) sessions.delete(hash(token));
		},
		issueChallenge(): string {
			const challenge = randomBytes(32).toString('base64url');
			challenges.set(challenge, now() + CHALLENGE_TTL_MS);
			return challenge;
		},
		/** Keep a challenge that the WebAuthn library generated, so it can be checked later. */
		rememberChallenge(challenge: string): void {
			challenges.set(challenge, now() + CHALLENGE_TTL_MS);
		},
		/** A challenge works once: it is removed on the first use, whether or not it verifies. */
		consumeChallenge(challenge: string): boolean {
			const expiry = challenges.get(challenge);
			challenges.delete(challenge);
			return expiry !== undefined && expiry > now();
		}
	};
}

export const sessions = createSessionStore();
