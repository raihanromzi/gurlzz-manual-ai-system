// Derived memory rebuild (Task 14). The vault is the source of truth and Honcho is derived from it.
// The rebuild is an explicit operation: it writes the vault's normalized chats into one Honcho
// workspace, and only into a throwaway workspace whose name starts with `rebuild-`. The real
// `hermes` workspace is refused here; putting her real data into it is an owner decision.
// Any upload whose hash is on the tombstone list is skipped, so a deleted chat does not return.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readTombstones } from '../deletion/deletion';

export class RebuildError extends Error {
	constructor(
		public code: string,
		message?: string
	) {
		super(message ?? code);
	}
}

export type RebuildOptions = {
	baseUrl: string; // e.g. http://127.0.0.1:8000/v3
	workspace: string; // must start with `rebuild-`
	vaultDir: string;
	tombstoneFile: string;
	fetchImpl?: typeof fetch;
	batchSize?: number;
};

export type RebuildReport = {
	uploads: number; // normalized files read
	skippedDeleted: number; // files skipped because their hash is tombstoned
	sessions: number; // created in this run
	sessionsAlreadyPresent: number; // existed already, so not written again
	messages: number;
	skippedLines: number; // media-only or empty lines
};

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);
const THROWAWAY = /^rebuild-[a-z0-9-]+$/;
const SHA256 = /^[a-f0-9]{64}$/;

type ChatLine = { id: string; sender: string; text: string; media: boolean };

/** Peer ids are derived from the sender name, so no name reaches Honcho in clear. */
export function peerFor(sender: string): string {
	return `chat-${createHash('sha256').update(sender).digest('hex').slice(0, 12)}`;
}

export async function rebuildFromVault(opts: RebuildOptions): Promise<RebuildReport> {
	const host = new URL(opts.baseUrl).hostname;
	if (!LOCAL_HOSTS.has(host)) throw new RebuildError('NON_LOCAL', 'Honcho must be on localhost');
	if (!THROWAWAY.test(opts.workspace))
		throw new RebuildError('NOT_THROWAWAY', 'the rebuild workspace must be named rebuild-*');

	const fetchImpl = opts.fetchImpl ?? fetch;
	const batch = opts.batchSize ?? 100;
	const tombstones = await readTombstones(opts.tombstoneFile);
	const report: RebuildReport = {
		uploads: 0,
		skippedDeleted: 0,
		sessions: 0,
		sessionsAlreadyPresent: 0,
		messages: 0,
		skippedLines: 0
	};

	const dir = join(opts.vaultDir, 'chats', 'normalized');
	const files = existsSync(dir)
		? readdirSync(dir)
				.filter((f) => f.endsWith('.jsonl'))
				.sort()
		: [];
	if (files.length === 0) return report;

	await post(fetchImpl, `${opts.baseUrl}/workspaces`, { id: opts.workspace }, [200, 201]);

	for (const file of files) {
		const uploadId = file.slice(0, -'.jsonl'.length);
		if (!SHA256.test(uploadId)) continue; // only files named by the import hash
		if (tombstones.has(uploadId)) {
			report.skippedDeleted += 1;
			continue;
		}
		report.uploads += 1;
		const lines = readFileSync(join(dir, file), 'utf8')
			.split('\n')
			.filter((l) => l.length > 0);
		const messages: { peer_id: string; content: string }[] = [];
		for (const raw of lines) {
			const rec = JSON.parse(raw) as ChatLine;
			if (rec.media || !rec.text || !rec.text.trim()) {
				report.skippedLines += 1;
				continue;
			}
			messages.push({ peer_id: peerFor(rec.sender), content: rec.text });
		}
		if (messages.length === 0) continue;

		// The session id comes from the upload hash. An existing session already holds this upload's
		// messages (Honcho answers 200), so it is skipped: a second run must not write them twice.
		const session = `upload-${uploadId.slice(0, 16)}`;
		const created = await post(
			fetchImpl,
			`${opts.baseUrl}/workspaces/${opts.workspace}/sessions`,
			{ id: session },
			[200, 201]
		);
		if (created.status === 200) {
			report.sessionsAlreadyPresent += 1;
			continue;
		}
		report.sessions += 1;
		for (let i = 0; i < messages.length; i += batch) {
			const chunk = messages.slice(i, i + batch);
			await post(
				fetchImpl,
				`${opts.baseUrl}/workspaces/${opts.workspace}/sessions/${session}/messages`,
				{ messages: chunk },
				[200, 201]
			);
			report.messages += chunk.length;
		}
	}
	return report;
}

async function post(
	fetchImpl: typeof fetch,
	url: string,
	body: unknown,
	okStatuses: number[]
): Promise<Response> {
	let res: Response;
	try {
		res = await fetchImpl(url, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body)
		});
	} catch {
		throw new RebuildError('NOT_REACHED', 'Honcho did not answer');
	}
	if (!okStatuses.includes(res.status)) throw new RebuildError(`HTTP_${res.status}`, url);
	return res;
}
