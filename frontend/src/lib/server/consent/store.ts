// Consent state and its log, stored as one JSON file outside the repo and the vault.
// The log holds events, times, versions and deletion scopes only (consentLogEntry).
import { mkdirSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
	consentLogEntry,
	transition,
	type ConsentEvent,
	type ConsentLogEntry,
	type ConsentState
} from './consent';

export interface ConsentRecord {
	state: ConsentState;
	log: ConsentLogEntry[];
}

export function readConsent(file: string): ConsentRecord {
	if (!existsSync(file)) return { state: { state: 'pending' }, log: [] };
	return JSON.parse(readFileSync(file, 'utf8')) as ConsentRecord;
}

function writeConsent(file: string, record: ConsentRecord): void {
	mkdirSync(dirname(file), { recursive: true });
	const tmp = `${file}.tmp`;
	writeFileSync(tmp, JSON.stringify(record, null, 2), { mode: 0o600 });
	renameSync(tmp, file);
}

/** Applies an event (stop, agree) and appends its log line. Impossible transitions throw. */
export function applyConsentEvent(file: string, event: ConsentEvent, at: Date): ConsentRecord {
	const current = readConsent(file);
	const next: ConsentRecord = {
		state: transition(current.state, event),
		log: [...current.log, consentLogEntry(event, at)]
	};
	writeConsent(file, next);
	return next;
}

/** Appends a deletion line without changing consent. Used after every deletion request. */
export function appendDeletionLog(file: string, scope: string[], at: Date): ConsentRecord {
	const current = readConsent(file);
	const entry: ConsentLogEntry = {
		at: at.toISOString(),
		event: 'delete',
		scope: scope as ConsentLogEntry['scope']
	};
	const next = { ...current, log: [...current.log, entry] };
	writeConsent(file, next);
	return next;
}
