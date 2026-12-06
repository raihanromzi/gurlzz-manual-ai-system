// Honcho memory deletion (Task 8). Honcho's workspace delete is asynchronous and refuses
// while any session is active, so the adapter deletes the sessions first, then the workspace,
// then polls the workspace list until the workspace is gone.
// Only localhost is allowed. A connection failure means the copy was not reached.
import { NotReachedError } from './deletion';

export class HonchoDeletionError extends Error {
	constructor(
		public code: string,
		message?: string
	) {
		super(message ?? code);
	}
}

export type HonchoOptions = {
	baseUrl: string; // e.g. http://127.0.0.1:8000/v3
	workspace: string; // e.g. hermes
	fetchImpl?: typeof fetch;
	sleep?: (ms: number) => Promise<void>;
	pollMs?: number;
	timeoutMs?: number;
};

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

function assertLocal(baseUrl: string): void {
	const host = new URL(baseUrl).hostname;
	if (!LOCAL_HOSTS.has(host))
		throw new HonchoDeletionError('NON_LOCAL', 'Honcho must be on localhost');
}

type Page = { items: { id: string }[]; pages: number };

/** Returns every item id from a paginated POST list endpoint. */
async function listIds(opts: Required<Pick<HonchoOptions, 'baseUrl' | 'fetchImpl'>>, path: string) {
	const ids: string[] = [];
	let page = 1;
	for (;;) {
		const url = `${opts.baseUrl}${path}?page=${page}&size=100`;
		const res = await send(opts.fetchImpl, url, { method: 'POST', body: '{}' });
		if (!res.ok) throw new HonchoDeletionError(`LIST_${res.status}`);
		const body = (await res.json()) as Page;
		ids.push(...body.items.map((i) => i.id));
		if (page >= body.pages) return ids;
		page += 1;
	}
}

async function send(fetchImpl: typeof fetch, url: string, init: RequestInit & { body?: string }) {
	try {
		return await fetchImpl(url, {
			...init,
			headers: { 'content-type': 'application/json' }
		});
	} catch {
		// Connection refused or timed out: the copy was not reached.
		throw new NotReachedError();
	}
}

/**
 * Deletes the workspace and its sessions, messages and conclusions. Returns the number of
 * items removed: each session deleted, plus one for the workspace when it existed.
 * Returns 0 without any delete call when the workspace is not there.
 */
export async function deleteHonchoWorkspace(opts: HonchoOptions): Promise<number> {
	assertLocal(opts.baseUrl);
	const fetchImpl = opts.fetchImpl ?? fetch;
	const sleep = opts.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
	const pollMs = opts.pollMs ?? 2000;
	const timeoutMs = opts.timeoutMs ?? 120_000;
	const base = { baseUrl: opts.baseUrl, fetchImpl };

	const workspaces = await listIds(base, '/workspaces/list');
	if (!workspaces.includes(opts.workspace)) return 0;

	const sessions = await listIds(
		base,
		`/workspaces/${encodeURIComponent(opts.workspace)}/sessions/list`
	);
	for (const id of sessions) {
		const res = await send(
			fetchImpl,
			`${opts.baseUrl}/workspaces/${encodeURIComponent(opts.workspace)}/sessions/${encodeURIComponent(id)}`,
			{ method: 'DELETE' }
		);
		if (res.status !== 202 && res.status !== 204 && res.status !== 404) {
			throw new HonchoDeletionError(`SESSION_${res.status}`);
		}
	}

	const del = await send(
		fetchImpl,
		`${opts.baseUrl}/workspaces/${encodeURIComponent(opts.workspace)}`,
		{ method: 'DELETE' }
	);
	if (del.status === 409) throw new HonchoDeletionError('ACTIVE_SESSIONS');
	if (del.status !== 202 && del.status !== 204 && del.status !== 404) {
		throw new HonchoDeletionError(`WORKSPACE_${del.status}`);
	}

	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		const left = await listIds(base, '/workspaces/list');
		if (!left.includes(opts.workspace)) return sessions.length + 1;
		await sleep(pollMs);
	}
	throw new HonchoDeletionError('PENDING', 'workspace deletion accepted but not finished in time');
}
