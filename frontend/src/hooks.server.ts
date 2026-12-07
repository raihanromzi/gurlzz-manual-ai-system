import { json, redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { SESSION_COOKIE } from './lib/server/auth/config';
import { sessions } from './lib/server/auth/sessions';
import { loadState, prepareSetup } from './lib/server/auth/passkey-state';
import { dashboardAuth, ready } from './lib/server/auth/better';

// Create the one-time setup token on server start while fewer than two passkeys exist.
prepareSetup();

const PUBLIC_PAGES = ['/login', '/setup'];
// Auth endpoints check their own rules (setup token, session, challenge). Status is read-only.
const PUBLIC_API = [
	'/api/auth/status',
	'/api/auth/login/',
	'/api/auth/register/',
	'/api/auth/logout',
	'/api/better-auth/'
];

export const handle: Handle = async ({ event, resolve }) => {
	const path = event.url.pathname;
	// Accounts are made by the owner on this Mac, never through the dashboard.
	if (path.startsWith('/api/better-auth/sign-up')) {
		return json({ message: 'Accounts are created on this Mac, not here.' }, { status: 403 });
	}
	const isPublic =
		PUBLIC_PAGES.includes(path) ||
		PUBLIC_API.some((p) => path.startsWith(p)) ||
		path.startsWith('/_app/') ||
		path === '/favicon.ico';
	if (isPublic) return resolve(event);

	if (sessions.isValidSession(event.cookies.get(SESSION_COOKIE))) return resolve(event);
	await ready;
	if (await dashboardAuth.api.getSession({ headers: event.request.headers })) return resolve(event);

	if (path.startsWith('/api/')) return json({ message: 'Sign in first.' }, { status: 401 });
	redirect(303, loadState().passkeys.length === 0 ? '/setup' : '/login');
};
