import { toSvelteKitHandler } from 'better-auth/svelte-kit';
import type { RequestHandler } from './$types';
import { dashboardAuth } from '../../../../lib/server/auth/better';

const handle = toSvelteKitHandler(dashboardAuth);

// Better Auth checks its own rules for sign-in and session. Sign-up is refused in hooks.server.ts.
export const GET: RequestHandler = ({ request }) => handle({ request });
export const POST: RequestHandler = ({ request }) => handle({ request });
