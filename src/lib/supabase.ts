import { createClient } from '@supabase/supabase-js';

const clean = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const env = import.meta.env;

// Keep only the site address. If ".../rest/v1/" or ".../auth/v1" was pasted from the dashboard,
// the extra path is dropped (supabase-js adds /rest/v1 and /auth/v1 by itself).
const normalizeUrl = (raw: string): string => {
  try {
    return new URL(raw).origin;
  } catch {
    return raw;
  }
};

const url = normalizeUrl(clean(env.VITE_SUPABASE_URL));
const anonKey = clean(env.VITE_SUPABASE_ANON_KEY);

/** True only when both values exist and look right (a real https project URL, not "NAME=value" typos). */
export const supabaseConfigured = Boolean(
  url && /^https?:\/\/[^\s=]+$/.test(url) && anonKey && !anonKey.includes('='),
);

// The app is configured ONLY through VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
// (.env locally, Environment Variables on Vercel). Never put the service_role key here.
export const supabase = createClient(
  supabaseConfigured ? url : 'http://localhost:54321',
  supabaseConfigured ? anonKey : 'unset',
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } },
);

export function getAuthEnvironmentInfo() {
  return {
    configured: supabaseConfigured,
    origin: typeof window !== 'undefined' ? window.location.origin : '',
    hostname: typeof window !== 'undefined' ? window.location.hostname : '',
  };
}

/** Throws the Supabase error so friendlyError() can turn it into a readable message. */
export function check<T extends { error: any }>(res: T): T {
  if (res.error) throw res.error;
  return res;
}

let channelCounter = 0;

/**
 * Live data without writing a server: load the data once, then reload it whenever the given
 * tables change (Supabase Realtime), and every 60 seconds as a safety net.
 * Returns an unsubscribe function, like a live listener.
 */
export function watch<T>(
  tables: string[],
  load: () => Promise<T>,
  onData: (value: T) => void,
  onError: (err: unknown) => void,
): () => void {
  let active = true;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const run = async () => {
    try {
      const value = await load();
      if (active) onData(value);
    } catch (err) {
      if (active) onError(err);
    }
  };
  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(run, 150);
  };

  void run();
  const channel = supabase.channel(`watch-${(channelCounter += 1)}-${tables.join('-')}`);
  for (const table of tables) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, schedule);
  }
  channel.subscribe();
  const poll = setInterval(run, 60_000);

  return () => {
    active = false;
    if (timer) clearTimeout(timer);
    clearInterval(poll);
    void supabase.removeChannel(channel);
  };
}
