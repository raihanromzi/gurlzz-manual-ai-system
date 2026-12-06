import type { PageServerLoad } from './$types';
import { loadState } from '../lib/server/auth/passkey-state';
import { DELETION_CATEGORIES } from '../lib/server/consent/consent';
import { readConsent } from '../lib/server/consent/store';
import { CONSENT_FILE } from '../lib/server/deletion/config';

export const load: PageServerLoad = () => {
	const passkeys = loadState().passkeys.map((p) => ({
		id: p.id,
		label: p.label,
		createdAt: p.createdAt
	}));
	const consent = readConsent(CONSENT_FILE).state;
	return { passkeys, consent, categories: [...DELETION_CATEGORIES] };
};
