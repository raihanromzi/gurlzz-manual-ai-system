import type { PageServerLoad } from './$types';
import { loadState } from '../lib/server/auth/passkey-state';
import { DELETION_CATEGORIES } from '../lib/server/consent/consent';
import { readConsent } from '../lib/server/consent/store';
import { CONSENT_FILE, defaultPaths } from '../lib/server/deletion/config';
import { loadEntry } from '../lib/server/diary/diary';
import { listPhotos } from '../lib/server/photos/store';

export const load: PageServerLoad = () => {
	const passkeys = loadState().passkeys.map((p) => ({
		id: p.id,
		label: p.label,
		createdAt: p.createdAt
	}));
	const consent = readConsent(CONSENT_FILE).state;
	// Local calendar day, as the owner sees it on this Mac.
	const today = new Date().toLocaleDateString('en-CA');
	const diary = loadEntry(defaultPaths().vaultDir, today);
	const photos = listPhotos(defaultPaths().vaultDir);
	return { passkeys, consent, categories: [...DELETION_CATEGORIES], diary, photos };
};
