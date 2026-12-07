// Use cases for the dashboard controls: stop collection, and delete her data.
// Order for a delete: stop first when asked (blocks collection), delete, then log the scope.
import {
	CONSENT_TEXT_VERSION,
	ConsentError,
	deletionScope,
	type DeletionCategory,
	type ConsentState
} from '../consent/consent';
import { appendDeletionLog, applyConsentEvent, readConsent } from '../consent/store';
import { runDeletion, type DeletionReport, type Inventory } from './deletion';

/** Records her agreement to the given text version. Only the owner's dashboard calls this. */
export async function agreeCollection(
	consentFile: string,
	version: string,
	now: Date
): Promise<ConsentState> {
	if (version !== CONSENT_TEXT_VERSION) {
		throw new ConsentError(`Consent text version must be ${CONSENT_TEXT_VERSION}.`);
	}
	return applyConsentEvent(consentFile, { type: 'agree', version }, now).state;
}

export async function stopCollection(consentFile: string, now: Date): Promise<ConsentState> {
	return applyConsentEvent(consentFile, { type: 'stop' }, now).state;
}

export type DeleteRequest = {
	kind: 'full' | 'partial';
	categories?: string[];
	alsoStop: boolean;
};

export async function deleteHerData(opts: {
	request: DeleteRequest;
	consentFile: string;
	tombstonePath: string;
	inventory: Inventory;
	now: Date;
}): Promise<{ report: DeletionReport; consent: ConsentState }> {
	const scope: DeletionCategory[] = deletionScope(opts.request.kind, opts.request.categories);
	if (opts.request.alsoStop && readConsent(opts.consentFile).state.state === 'active') {
		applyConsentEvent(opts.consentFile, { type: 'stop' }, opts.now);
	}
	const report = await runDeletion({
		scope,
		inventory: opts.inventory,
		tombstonePath: opts.tombstonePath,
		now: opts.now
	});
	appendDeletionLog(opts.consentFile, scope, opts.now);
	return { report, consent: readConsent(opts.consentFile).state };
}
