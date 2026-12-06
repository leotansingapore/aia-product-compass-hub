// "View as a person": while an admin is signed in as someone else, nothing saves.
// Imported first in main.tsx: supabase-js captures `fetch` when its client is created,
// so the guard must be in place before src/integrations/supabase/client.ts loads.
// The guard checks on every request: a tab opened before viewing started shares the same session.

export const VIEW_AS_KEY = 'view-as-person';

export interface ViewAsPerson {
  /** The admin's own stored session, written back by "Back to my account". */
  admin: { access_token: string; refresh_token: string; expires_at?: number };
  userId: string;
  name: string;
  /** Where the admin was when they started, so leaving takes them back there. */
  returnTo: string;
}

export function readViewAsPerson(): ViewAsPerson | null {
  try {
    const raw = localStorage.getItem(VIEW_AS_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return v?.admin?.refresh_token && v.userId ? (v as ViewAsPerson) : null;
  } catch {
    return null;
  }
}

// RPCs that only read, by exact name, so a new RPC is blocked until it is known to only read.
const READ_RPCS = new Set([
  'get_cohort_display_names',
  'get_core_video_catalog',
  'get_learner_completed_items',
  'get_learner_leaderboard',
  'get_learning_leaderboard',
  'get_team_progress',
  'get_user_admin_role',
  // Product analytics, for a master admin viewing another admin.
  'app_daily_active',
  'app_event_volume',
  'app_feature_adoption',
  'app_feature_detail',
  'app_retention_cohorts',
  'app_usage_overview',
  'app_user_engagement',
]);
// Edge functions that only read. The rest write, send or spend AI credits.
const READ_FUNCTIONS = new Set(['aia-training-directory', 'recap-video-proxy']);

/** Decided by method and path, never by body shape: `.delete().select()` sends no body. */
export function isBlockedWrite(url: string, method: string): boolean {
  let u: URL;
  try {
    u = new URL(url, 'http://localhost');
  } catch {
    return false;
  }
  if (!u.hostname.endsWith('.supabase.co')) return false;
  const m = method.toUpperCase();
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return false;
  const path = u.pathname;
  // Token refresh and sign-out stay open; PUT /user would change their email or password.
  if (path.startsWith('/auth/v1/')) return m === 'PUT';
  if (path.startsWith('/rest/v1/rpc/')) return !READ_RPCS.has(path.slice('/rest/v1/rpc/'.length));
  if (path.startsWith('/storage/v1/object/sign/') || path.startsWith('/storage/v1/object/list/')) return false;
  if (path.startsWith('/functions/v1/')) return !READ_FUNCTIONS.has(path.split('/')[3] ?? '');
  return true;
}

const blockedResponse = () =>
  new Response(
    JSON.stringify({
      code: 'VIEW_AS_READ_ONLY',
      message: 'Viewing as someone else: changes are not saved',
      error: 'Viewing as someone else: changes are not saved',
    }),
    { status: 403, headers: { 'Content-Type': 'application/json' } },
  );

if (typeof window !== 'undefined') {
  const realFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (readViewAsPerson()) {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
      if (isBlockedWrite(url, method)) {
        console.warn(`[view-as] blocked ${method} ${url}`);
        return Promise.resolve(blockedResponse());
      }
    }
    return realFetch(input, init);
  };
}
