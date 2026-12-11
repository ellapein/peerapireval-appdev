import { createClient } from '@supabase/supabase-js';

const clean = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const env = import.meta.env;

// Only the site address is used. If ".../rest/v1/" or ".../auth/v1" is pasted from the dashboard,
// the extra path is dropped, because supabase-js adds /rest/v1, /auth/v1 and so on by itself.
const normalizeUrl = (raw: string) => {
  try {
    return new URL(raw).origin;
  } catch {
    return raw;
  }
};

const url = normalizeUrl(clean(env.VITE_SUPABASE_URL));
// Supabase calls this the "anon" key (older projects) or the "publishable" key (newer projects). Either works.
const anonKey = clean(env.VITE_SUPABASE_ANON_KEY) || clean(env.VITE_SUPABASE_PUBLISHABLE_KEY);

/** True when valid Supabase credentials are supplied (Vercel Environment Variables or a local .env file). */
export const supabaseConfigured = Boolean(url && anonKey && /^https?:\/\//.test(url) && !url.includes('your-project'));

export const supabase = createClient(
  supabaseConfigured ? url : 'http://localhost:54321',
  supabaseConfigured ? anonKey : 'unset',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true, // finishes Google sign-in and password-reset links
      flowType: 'pkce',
    },
  },
);

export function getAuthEnvironmentInfo() {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  return { configured: supabaseConfigured, origin, hostname };
}