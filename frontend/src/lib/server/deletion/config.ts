// Paths for her data and the deletion inventory. Override with environment variables.
// Kept outside the repo. The vault path matches Task 5 (`~/Documents/Hermes/hermes-vault`).
import { homedir } from 'node:os';
import { join } from 'node:path';
import { NotReachedError, readTombstones, type Inventory } from './deletion';
import { deleteHonchoWorkspace } from './honcho';
import { rewriteVaultHistory, HISTORY_PATHS, removeTrashByTombstones } from './vault';

const home = homedir();

export type DeletionPaths = {
	vaultDir: string;
	hermesHome: string;
	memoryDir: string;
	tombstoneFile: string;
	honchoUrl: string;
	honchoWorkspace: string;
	/** Honcho deletion is permanent, so it runs only when this is true (F-27, F-29). */
	honchoEnabled: boolean;
	/** Dedupe index of imported messages (ids only), kept outside the vault. */
	chatIndexFile: string;
};

export function defaultPaths(env: NodeJS.ProcessEnv = process.env): DeletionPaths {
	const hermesHome = env.HERMES_HOME ?? join(home, 'hermes-native');
	return {
		vaultDir: env.HERMES_VAULT_DIR ?? join(home, 'Documents', 'Hermes', 'hermes-vault'),
		hermesHome,
		memoryDir: env.HERMES_MEMORY_DIR ?? join(home, '.hermes', 'memories'),
		tombstoneFile:
			env.DASHBOARD_TOMBSTONE_FILE ?? join(hermesHome, 'data', 'deletion-tombstones.json'),
		honchoUrl: env.HONCHO_URL ?? 'http://127.0.0.1:8000/v3',
		honchoWorkspace: env.HONCHO_WORKSPACE ?? 'hermes',
		honchoEnabled: env.HONCHO_DELETE_ENABLED === '1',
		chatIndexFile: join(hermesHome, 'data', 'chat-import-index.json')
	};
}

/** Consent state and its log (no content). */
export const CONSENT_FILE =
	process.env.DASHBOARD_CONSENT_FILE ??
	join(defaultPaths().hermesHome, 'data', 'consent-state.json');
export const TOMBSTONE_FILE = defaultPaths().tombstoneFile;

/** Export reminder settings: a switch, an anchor day and the last upload time (no content). */
export const REMINDER_FILE =
	process.env.DASHBOARD_REMINDER_FILE ??
	join(defaultPaths().hermesHome, 'data', 'reminder-settings.json');

/**
 * What a deletion touches on this Mac. Honcho deletes the whole workspace (her chats are not
 * separable by peer, F-29). The vault trash removes only files whose bytes match a tombstone,
 * The diary folder is removed by the `diary` category (F-48). The vault git history is rewritten
 * for chats, reports and diary (F-47, decision 11).
 */
export function buildInventory(p: DeletionPaths = defaultPaths()): Inventory {
	const { vaultDir } = p;
	return {
		diary: [{ kind: 'dir', label: 'diary entries', path: join(vaultDir, 'diary') }],
		photos: [
			{
				kind: 'dir',
				label: 'photos (sanitized files and sidecars)',
				path: join(vaultDir, 'photos')
			}
		],
		vault_chats: [
			{
				kind: 'dir',
				label: 'vault chats (normalized)',
				path: join(vaultDir, 'chats', 'normalized')
			},
			{ kind: 'files', label: 'chat import index', paths: [p.chatIndexFile] }
		],
		raw_exports: [{ kind: 'dir', label: 'raw exports', path: join(vaultDir, 'chats', 'raw') }],
		analysis_reports: [{ kind: 'dir', label: 'analysis reports', path: join(vaultDir, 'reports') }],
		hermes_memory: [
			{
				kind: 'files',
				label: 'Hermes memory files',
				paths: [join(p.memoryDir, 'MEMORY.md'), join(p.memoryDir, 'USER.md')]
			}
		],
		hermes_logs: [
			{
				kind: 'files',
				label: 'Hermes log',
				paths: [join(p.hermesHome, 'logs', 'hermes.log')]
			}
		],
		honcho_memory: [
			{
				kind: 'external',
				label: `Honcho workspace ${p.honchoWorkspace} (sessions, messages, conclusions)`,
				remove: async () => {
					if (!p.honchoEnabled) throw new NotReachedError();
					return deleteHonchoWorkspace({ baseUrl: p.honchoUrl, workspace: p.honchoWorkspace });
				}
			}
		],
		vault_history: [
			{
				kind: 'external',
				label: 'vault git history (chats and reports)',
				remove: () => rewriteVaultHistory(vaultDir, HISTORY_PATHS)
			}
		],
		trash: [
			{
				kind: 'external',
				label: 'vault trash (files matching tombstones)',
				remove: async () =>
					removeTrashByTombstones(join(vaultDir, '.trash'), await readTombstones(p.tombstoneFile))
			}
		]
	};
}
