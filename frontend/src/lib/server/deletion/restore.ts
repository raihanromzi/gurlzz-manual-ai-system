// Restore check (Task 9, F-78). A restore brings files back from an older vault commit. Any file whose
// bytes match a tombstone (something deleted before) must not come back. This module lists those
// files for a restore. It returns paths only, never content, so the list is safe to log.
import { readTombstones, contentHash } from './deletion';

export type RestoreFile = { path: string; content: Buffer };

export class RestoreRefused extends Error {
	constructor(public readonly paths: string[]) {
		super(`RESTORE_REFUSED: ${paths.length} deleted file(s) would come back`);
	}
}

/** Paths of the files whose bytes match a tombstone. Empty means the restore may proceed. */
export async function tombstonedPaths(storePath: string, files: RestoreFile[]): Promise<string[]> {
	const tombstones = await readTombstones(storePath);
	return files.filter((f) => tombstones.has(contentHash(f.content))).map((f) => f.path);
}

/** Throws RestoreRefused when any file matches a tombstone. */
export async function assertRestorable(storePath: string, files: RestoreFile[]): Promise<void> {
	const hits = await tombstonedPaths(storePath, files);
	if (hits.length > 0) throw new RestoreRefused(hits);
}
