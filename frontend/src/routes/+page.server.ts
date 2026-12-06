import type { PageServerLoad } from './$types';
import { loadState } from '../lib/server/auth/passkey-state';

export const load: PageServerLoad = () => {
	const passkeys = loadState().passkeys.map((p) => ({
		id: p.id,
		label: p.label,
		createdAt: p.createdAt
	}));
	return { passkeys };
};
