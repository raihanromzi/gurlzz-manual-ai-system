import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CONSENT_TEXT_VERSION, ConsentError } from '../consent/consent';
import { readConsent } from '../consent/store';
import { agreeCollection, stopCollection } from './service';

// Synthetic consent file only.
let root: string;
let file: string;
beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'hermes-agree-'));
	file = path.join(root, 'consent.json');
});
afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

describe('recording her agreement', () => {
	it('moves pending to active for the current text version and logs it', async () => {
		const state = await agreeCollection(
			file,
			CONSENT_TEXT_VERSION,
			new Date('2026-12-07T10:00:00Z')
		);
		expect(state).toEqual({ state: 'active', version: CONSENT_TEXT_VERSION });
		const record = readConsent(file);
		expect(record.log.at(-1)).toMatchObject({ event: 'agree', version: CONSENT_TEXT_VERSION });
	});

	it('refuses any other text version', async () => {
		await expect(agreeCollection(file, '1999-01-01-en', new Date())).rejects.toBeInstanceOf(
			ConsentError
		);
		expect(readConsent(file).state).toEqual({ state: 'pending' });
	});

	it('refuses a second agreement while active', async () => {
		await agreeCollection(file, CONSENT_TEXT_VERSION, new Date());
		await expect(agreeCollection(file, CONSENT_TEXT_VERSION, new Date())).rejects.toBeInstanceOf(
			ConsentError
		);
	});

	it('allows agreeing again only after a stop, with a new version', async () => {
		await agreeCollection(file, CONSENT_TEXT_VERSION, new Date());
		await stopCollection(file, new Date());
		// Same version after a stop is refused by the state machine.
		await expect(agreeCollection(file, CONSENT_TEXT_VERSION, new Date())).rejects.toBeInstanceOf(
			ConsentError
		);
	});
});
