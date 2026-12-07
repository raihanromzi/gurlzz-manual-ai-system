/**
 * Consent state for collecting and analysing her chats (Task 7).
 * Pure functions only: no file or network access, and no message content.
 * The diary is never part of any consent or deletion scope.
 */

export class ConsentError extends Error {}

/** Version of the consent text she agreed to (English, consent-draft.md). Change it when the text changes. */
export const CONSENT_TEXT_VERSION = '2026-12-07-en';

export type ConsentState =
	| { state: 'pending' }
	| { state: 'active'; version: string }
	| { state: 'stopped'; lastVersion: string };

export type ConsentEvent =
	| { type: 'agree'; version: string }
	| { type: 'stop' }
	| { type: 'delete'; scope: DeletionCategory[] };

/** Copies on this Mac that a deletion request can reach. Provider-side copies are not listed. */
export const DELETION_CATEGORIES = [
	'vault_chats',
	'diary',
	'photos',
	'raw_exports',
	'vault_history',
	'analysis_reports',
	'honcho_memory',
	'hermes_memory',
	'hermes_logs',
	'trash'
] as const;

export type DeletionCategory = (typeof DELETION_CATEGORIES)[number];

/** Agreement moves pending or stopped to active. Stop moves active to stopped. */
export function transition(current: ConsentState, event: ConsentEvent): ConsentState {
	if (event.type === 'agree') {
		if (current.state === 'active') throw new ConsentError('Already agreed.');
		if (current.state === 'stopped' && current.lastVersion === event.version)
			throw new ConsentError('Stopped consent needs a new version to agree again.');
		return { state: 'active', version: event.version };
	}
	if (event.type === 'stop') {
		if (current.state !== 'active') throw new ConsentError('Nothing to stop.');
		return { state: 'stopped', lastVersion: current.version };
	}
	throw new ConsentError('Deletion does not change the consent state.');
}

/** Collection and analysis are allowed only while agreed. */
export function canCollect(current: ConsentState): boolean {
	return current.state === 'active';
}

/** Full covers every category. Partial covers only the chosen ones, and it must name at least one. */
export function deletionScope(
	kind: 'full' | 'partial',
	categories?: readonly string[]
): DeletionCategory[] {
	if (kind === 'full') return [...DELETION_CATEGORIES];
	if (!categories || categories.length === 0)
		throw new ConsentError('A partial deletion must name at least one category.');
	for (const c of categories) {
		if (!(DELETION_CATEGORIES as readonly string[]).includes(c))
			throw new ConsentError(`Unknown deletion category: ${c}`);
	}
	return [...new Set(categories as DeletionCategory[])];
}

export type ConsentLogEntry = {
	at: string;
	event: 'agree' | 'stop' | 'delete';
	version?: string;
	scope?: DeletionCategory[];
};

/** Log line for the consent record. It holds the event, time, version and deletion scope only. */
export function consentLogEntry(event: ConsentEvent, at: Date): ConsentLogEntry {
	const base = { at: at.toISOString() };
	if (event.type === 'agree') return { ...base, event: 'agree', version: event.version };
	if (event.type === 'stop') return { ...base, event: 'stop' };
	return { ...base, event: 'delete', scope: [...event.scope] };
}

/** Guard for every collection or analysis path. */
export function assertCollectionAllowed(state: ConsentState): void {
	if (!canCollect(state))
		throw new ConsentError('Collection is not allowed: consent is not active.');
}
