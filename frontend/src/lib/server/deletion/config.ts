// Paths for her data and the deletion inventory. Override with environment variables.
// Kept outside the repo. The vault path matches Task 5 (`~/Documents/Hermes/hermes-vault`).
import { homedir } from 'node:os';
import { join } from 'node:path';
import { NotReachedError, type Inventory } from './deletion';

const home = homedir();

export const VAULT_DIR =
	process.env.HERMES_VAULT_DIR ?? join(home, 'Documents', 'Hermes', 'hermes-vault');
export const HERMES_HOME = process.env.HERMES_HOME ?? join(home, 'hermes-native');
export const HERMES_MEMORY_DIR = process.env.HERMES_MEMORY_DIR ?? join(home, '.hermes', 'memories');
/** Consent state and its log (no content). */
export const CONSENT_FILE =
	process.env.DASHBOARD_CONSENT_FILE ?? join(HERMES_HOME, 'data', 'consent-state.json');
/** Hashes of deleted files, so the same bytes are refused on restore or import. */
export const TOMBSTONE_FILE =
	process.env.DASHBOARD_TOMBSTONE_FILE ?? join(HERMES_HOME, 'data', 'deletion-tombstones.json');

/**
 * What a deletion touches on this Mac. Honcho is not wired yet: its copies report
 * `not_reached` until the owner confirms the permanent-deletion procedure (F-27).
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
				label: 'Honcho memory (Postgres, Redis)',
				remove: async () => {
					throw new NotReachedError();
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
