import { describe, expect, it } from 'vitest';
import {
	DELETION_CATEGORIES,
	ConsentError,
	canCollect,
	consentLogEntry,
	deletionScope,
	transition
} from './consent';

describe('consent state transitions', () => {
	it('starts pending, then becomes active on agreement', () => {
		const s = transition({ state: 'pending' }, { type: 'agree', version: '2026-12-06' });
		expect(s).toEqual({ state: 'active', version: '2026-12-06' });
	});

	it('stop moves active to stopped and blocks collection', () => {
		const s = transition({ state: 'active', version: 'v1' }, { type: 'stop' });
		expect(s.state).toBe('stopped');
		expect(canCollect(s)).toBe(false);
	});

	it('a stopped state needs a new agreement with a new version', () => {
		const stopped = transition({ state: 'active', version: 'v1' }, { type: 'stop' });
		expect(() => transition(stopped, { type: 'agree', version: 'v1' })).toThrow(ConsentError);
		const again = transition(stopped, { type: 'agree', version: 'v2' });
		expect(again).toEqual({ state: 'active', version: 'v2' });
	});

	it('refuses stop when nothing was agreed, and refuses agree while active', () => {
		expect(() => transition({ state: 'pending' }, { type: 'stop' })).toThrow(ConsentError);
		expect(() =>
			transition({ state: 'active', version: 'v1' }, { type: 'agree', version: 'v2' })
		).toThrow(ConsentError);
	});

	it('collection is allowed only when active', () => {
		expect(canCollect({ state: 'pending' })).toBe(false);
		expect(canCollect({ state: 'active', version: 'v1' })).toBe(true);
	});
});

describe('deletion scope', () => {
	it('a full request covers every category', () => {
		expect(deletionScope('full')).toEqual([...DELETION_CATEGORIES]);
	});

	it('a partial request covers only the chosen categories', () => {
		expect(deletionScope('partial', ['raw_exports', 'hermes_logs'])).toEqual([
			'raw_exports',
			'hermes_logs'
		]);
	});

	it('accepts the diary category, and rejects unknown categories', () => {
		expect(DELETION_CATEGORIES).toContain('diary');
		expect(DELETION_CATEGORIES).toContain('photos');
		expect(deletionScope('partial', ['diary'])).toEqual(['diary']);
		expect(() => deletionScope('partial', ['provider_copies' as never])).toThrow(ConsentError);
		expect(() => deletionScope('partial', [])).toThrow(ConsentError);
	});

	it('lists the provider copies as not deletable, not as a category', () => {
		expect(DELETION_CATEGORIES).not.toContain('provider_copies' as never);
	});
});

describe('consent log entries', () => {
	it('keeps only event fields, never message text or names', () => {
		const entry = consentLogEntry(
			{ type: 'agree', version: 'v1' },
			new Date('2026-12-06T10:00:00Z')
		);
		expect(Object.keys(entry).sort()).toEqual(['at', 'event', 'version']);
		expect(entry).toEqual({ at: '2026-12-06T10:00:00.000Z', event: 'agree', version: 'v1' });
	});

	it('logs a deletion event with its scope list, not the deleted data', () => {
		const entry = consentLogEntry(
			{ type: 'delete', scope: ['raw_exports'] },
			new Date('2026-12-06T10:00:00Z')
		);
		expect(entry).toEqual({
			at: '2026-12-06T10:00:00.000Z',
			event: 'delete',
			scope: ['raw_exports']
		});
	});
});
