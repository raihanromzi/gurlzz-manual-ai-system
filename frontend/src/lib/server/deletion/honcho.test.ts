import { describe, expect, it } from 'vitest';
import { NotReachedError } from './deletion';
import { HonchoDeletionError, deleteHonchoWorkspace } from './honcho';

// A fake Honcho on localhost. Deletes are accepted and only take effect on a later poll,
// like the real background queue. Synthetic ids only.
function fakeHoncho(
	opts: { workspaces?: string[]; sessions?: string[]; activeConflict?: boolean } = {}
) {
	const workspaces = new Set(opts.workspaces ?? ['hermes', 'other']);
	const sessions = new Set(opts.sessions ?? ['s1', 's2']);
	const calls: string[] = [];
	let pendingWorkspaceRemoval = false;
	const fetchImpl = (async (url: string, init?: RequestInit) => {
		const method = init?.method ?? 'GET';
		const path = new URL(url).pathname;
		calls.push(`${method} ${path}`);
		const json = (status: number, body: unknown) =>
			new Response(JSON.stringify(body), {
				status,
				headers: { 'content-type': 'application/json' }
			});
		if (method === 'POST' && path === '/v3/workspaces/list') {
			if (pendingWorkspaceRemoval) workspaces.delete('hermes');
			return json(200, { items: [...workspaces].map((id) => ({ id })), pages: 1 });
		}
		const m = path.match(/^\/v3\/workspaces\/([^/]+)\/sessions\/list$/);
		if (method === 'POST' && m) {
			return json(200, { items: [...sessions].map((id) => ({ id })), pages: 1 });
		}
		const s = path.match(/^\/v3\/workspaces\/([^/]+)\/sessions\/([^/]+)$/);
		if (method === 'DELETE' && s) {
			sessions.delete(s[2]);
			return new Response(null, { status: 202 });
		}
		const w = path.match(/^\/v3\/workspaces\/([^/]+)$/);
		if (method === 'DELETE' && w) {
			if (opts.activeConflict || sessions.size > 0) return json(409, { message: 'active' });
			pendingWorkspaceRemoval = true;
			return json(202, { message: 'accepted' });
		}
		return json(404, {});
	}) as typeof fetch;
	return { fetchImpl, calls, sessions, workspaces };
}

const base = {
	baseUrl: 'http://127.0.0.1:8000/v3',
	workspace: 'hermes',
	sleep: async () => {},
	pollMs: 1
};

describe('Honcho workspace deletion', () => {
	it('deletes sessions, then the workspace, and returns when the workspace is gone', async () => {
		const fake = fakeHoncho();
		const removed = await deleteHonchoWorkspace({ ...base, fetchImpl: fake.fetchImpl });
		expect(removed).toBe(3); // two sessions plus the workspace
		expect(fake.workspaces.has('hermes')).toBe(false);
		expect(fake.workspaces.has('other')).toBe(true); // other workspaces are never touched
		const order = fake.calls.filter((c) => c.startsWith('DELETE'));
		expect(order[order.length - 1]).toBe('DELETE /v3/workspaces/hermes');
	});

	it('makes no delete calls when the workspace is absent', async () => {
		const fake = fakeHoncho({ workspaces: ['other'] });
		const removed = await deleteHonchoWorkspace({ ...base, fetchImpl: fake.fetchImpl });
		expect(removed).toBe(0);
		expect(fake.calls.some((c) => c.startsWith('DELETE'))).toBe(false);
	});

	it('refuses a non-local Honcho address before any call', async () => {
		const fake = fakeHoncho();
		await expect(
			deleteHonchoWorkspace({
				...base,
				baseUrl: 'https://honcho.example.com/v3',
				fetchImpl: fake.fetchImpl
			})
		).rejects.toMatchObject({ code: 'NON_LOCAL' });
		expect(fake.calls).toEqual([]);
	});

	it('reports a connection failure as not reached', async () => {
		const down = (async () => {
			throw new TypeError('fetch failed');
		}) as typeof fetch;
		await expect(deleteHonchoWorkspace({ ...base, fetchImpl: down })).rejects.toBeInstanceOf(
			NotReachedError
		);
	});

	it('surfaces a 409 from the workspace delete with a code', async () => {
		const fake = fakeHoncho({ activeConflict: true, sessions: [] });
		await expect(
			deleteHonchoWorkspace({ ...base, fetchImpl: fake.fetchImpl })
		).rejects.toMatchObject({
			code: 'ACTIVE_SESSIONS'
		});
	});

	it('reports PENDING when the workspace is still there at the timeout', async () => {
		const fake = fakeHoncho();
		const stuck = (async (url: string, init?: RequestInit) => {
			// Never finish the removal: the workspace stays in the list.
			if (init?.method === 'POST' && new URL(url).pathname === '/v3/workspaces/list') {
				return new Response(JSON.stringify({ items: [{ id: 'hermes' }], pages: 1 }), {
					status: 200
				});
			}
			return fake.fetchImpl(url, init);
		}) as typeof fetch;
		await expect(
			deleteHonchoWorkspace({
				...base,
				fetchImpl: stuck,
				timeoutMs: 10,
				sleep: async () => {}
			})
		).rejects.toBeInstanceOf(HonchoDeletionError);
	});
});
