import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConsentError } from '../consent/consent';
import { applyConsentEvent, readConsent } from '../consent/store';
import { deleteHerData, stopCollection } from './service';
import { NotReachedError } from './deletion';
import { buildInventory } from './config';

// Synthetic markers only.
const MARKER = 'SYNTHETIC-SERVICE-MARKER';
let root: string;
let consentFile: string;
let tombstonePath: string;

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'hermes-svc-'));
	consentFile = path.join(root, 'data', 'consent.json');
	tombstonePath = path.join(root, 'data', 't.json');
});
afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

function inventoryIn(dir: string) {
	return {
		vault_chats: [{ kind: 'dir' as const, label: 'chats', path: path.join(dir, 'chats') }],
		analysis_reports: [{ kind: 'dir' as const, label: 'reports', path: path.join(dir, 'reports') }],
		honcho_memory: [
			{
				kind: 'external' as const,
				label: 'honcho',
				remove: async () => {
					throw new NotReachedError();
				}
			}
		]
	};
}

async function seedChat(dir: string) {
	await mkdir(path.join(dir, 'chats'), { recursive: true });
	await writeFile(path.join(dir, 'chats', 'c.md'), `${MARKER}-chat`);
	await mkdir(path.join(dir, 'reports'), { recursive: true });
	await writeFile(path.join(dir, 'reports', 'r.md'), `${MARKER}-report`);
}

describe('stop collection', () => {
	it('moves active consent to stopped and logs the event', async () => {
		applyConsentEvent(
			consentFile,
			{ type: 'agree', version: 'v1' },
			new Date('2026-12-01T00:00:00Z')
		);
		const state = await stopCollection(consentFile, new Date('2026-12-07T00:00:00Z'));
		expect(state).toEqual({ state: 'stopped', lastVersion: 'v1' });
		const log = readConsent(consentFile).log;
		expect(log.map((e) => e.event)).toEqual(['agree', 'stop']);
	});

	it('refuses to stop when consent is not active', async () => {
		await expect(stopCollection(consentFile, new Date())).rejects.toThrow(ConsentError);
	});
});

describe('delete her data', () => {
	it('full delete removes chats and reports, logs the scope, and keeps consent unless asked', async () => {
		await seedChat(root);
		applyConsentEvent(consentFile, { type: 'agree', version: 'v1' }, new Date());
		const { report, consent } = await deleteHerData({
			request: { kind: 'full', alsoStop: false },
			consentFile,
			tombstonePath,
			inventory: inventoryIn(root),
			now: new Date('2026-12-07T00:00:00Z')
		});
		expect(await readdir(path.join(root, 'chats'))).toEqual([]);
		expect(await readdir(path.join(root, 'reports'))).toEqual([]);
		expect(report.results.find((r) => r.label === 'honcho')?.outcome).toBe('not_reached');
		expect(consent).toEqual({ state: 'active', version: 'v1' });
		const last = readConsent(consentFile).log.at(-1);
		expect(last?.event).toBe('delete');
		expect(last?.scope).toContain('honcho_memory');
		expect(JSON.stringify(readConsent(consentFile))).not.toContain(MARKER);
	});

	it('alsoStop blocks collection as part of the same request', async () => {
		await seedChat(root);
		applyConsentEvent(consentFile, { type: 'agree', version: 'v1' }, new Date());
		const { consent } = await deleteHerData({
			request: { kind: 'partial', categories: ['vault_chats'], alsoStop: true },
			consentFile,
			tombstonePath,
			inventory: inventoryIn(root),
			now: new Date()
		});
		expect(consent).toEqual({ state: 'stopped', lastVersion: 'v1' });
		expect(await readFile(path.join(root, 'reports', 'r.md'), 'utf8')).toBe(`${MARKER}-report`);
	});

	it('refuses a partial request with no categories', async () => {
		await expect(
			deleteHerData({
				request: { kind: 'partial', categories: [], alsoStop: false },
				consentFile,
				tombstonePath,
				inventory: {},
				now: new Date()
			})
		).rejects.toThrow(ConsentError);
	});
});

describe('default inventory', () => {
	it('names every category the deletion list needs, and the diary folder only under the diary category', () => {
		const inv = buildInventory();
		const labels = Object.values(inv)
			.flat()
			.map((t) => t.label)
			.join(' | ');
		expect(labels).toMatch(/Honcho/);
		const paths = Object.values(inv)
			.flat()
			.flatMap((t) => (t.kind === 'dir' ? [t.path] : t.kind === 'files' ? t.paths : []));
		// The folder file target, then the history rewrite of the same folder (external, no path).
		expect(inv.diary?.map((t) => (t.kind === 'dir' ? t.path : ''))).toEqual([
			expect.stringMatching(/\/diary$/),
			''
		]);
		expect(
			Object.entries(inv)
				.filter(([, ts]) =>
					ts.some((t) => t.kind !== 'external' && JSON.stringify(t).includes('/diary'))
				)
				.map(([k]) => k)
		).toEqual(['diary']);
	});
});
