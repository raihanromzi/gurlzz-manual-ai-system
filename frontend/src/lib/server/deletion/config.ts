// Paths for her data and the deletion inventory. Override with environment variables.
// Kept outside the repo. The vault path matches Task 5 (`~/Documents/Hermes/hermes-vault`).
import { homedir } from 'node:os';
import { join } from 'node:path';
import { NotReachedError, type Inventory } from './deletion';
import { deleteHonchoWorkspace } from './honcho';

const home = homedir();

export const VAULT_DIR =
	process.env.HERMES_VAULT_DIR ?? join(home, 'Documents', 'Hermes', 'hermes-vault');
export const HERMES_HOME = process.env.HERMES_HOME ?? join(home, 'hermes-native');
export const HERMES_MEMORY_DIR = process.env.HERMES_MEMORY_DIR ?? join(home, '.hermes', 'memories');
export const HONCHO_URL = process.env.HONCHO_URL ?? 'http://127.0.0.1:8000/v3';
export const HONCHO_WORKSPACE = process.env.HONCHO_WORKSPACE ?? 'hermes';
/** Consent state and its log (no content). */
export const CONSENT_FILE =
	process.env.DASHBOARD_CONSENT_FILE ?? join(HERMES_HOME, 'data', 'consent-state.json');
/** Hashes of deleted files, so the same bytes are refused on restore or import. */
export const TOMBSTONE_FILE =
	process.env.DASHBOARD_TOMBSTONE_FILE ?? join(HERMES_HOME, 'data', 'deletion-tombstones.json');

/**
 * What a deletion touches on this Mac. Honcho deletes the whole workspace (her chats are not
 * separable by peer, F-29), and is off unless HONCHO_DELETE_ENABLED=1 is set.
 * The vault `.trash` also holds diary files, so it is not deleted yet either.
 */
export function buildInventory(): Inventory {
	return {
		vault_chats: [
			{
				kind: 'dir',
				label: 'vault chats (normalized)',
				path: join(VAULT_DIR, 'chats', 'normalized')
			}
		],
		raw_exports: [{ kind: 'dir', label: 'raw exports', path: join(VAULT_DIR, 'chats', 'raw') }],
		analysis_reports: [
			{ kind: 'dir', label: 'analysis reports', path: join(VAULT_DIR, 'reports') }
		],
		hermes_memory: [
			{
				kind: 'files',
				label: 'Hermes memory files',
				paths: [join(HERMES_MEMORY_DIR, 'MEMORY.md'), join(HERMES_MEMORY_DIR, 'USER.md')]
			}
		],
		hermes_logs: [
			{ kind: 'files', label: 'Hermes log', paths: [join(HERMES_HOME, 'logs', 'hermes.log')] }
		],
		honcho_memory: [
			{
				kind: 'external',
				label: `Honcho workspace ${HONCHO_WORKSPACE} (sessions, messages, conclusions)`,
				remove: async () => {
					// Off until the owner turns it on: the deletion is permanent (F-27, F-29).
					if (process.env.HONCHO_DELETE_ENABLED !== '1') throw new NotReachedError();
					return deleteHonchoWorkspace({ baseUrl: HONCHO_URL, workspace: HONCHO_WORKSPACE });
				}
			}
		],
		vault_history: [
			{
				kind: 'external',
				label: 'vault git history',
				remove: async () => {
					throw new NotReachedError();
				}
			}
		],
		trash: [
			{
				kind: 'external',
				label: 'vault trash (not wired)',
				remove: async () => {
					throw new NotReachedError();
				}
			}
		]
	};
}
