import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { supabase, supabaseConfigured } from '../lib/supabase';
import * as authService from '../services/authService';
import { getProfile, subscribeProfile } from '../services/userService';

const AuthContext = createContext(null);

/** Gives the signed-in Supabase user the small shape the pages expect. */
const toAuthUser = (user) =>
  user
    ? {
        uid: user.id,
        id: user.id,
        email: user.email ?? '',
        displayName: String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? ''),
      }
    : null;

export function AuthProvider({ children }) {
  const [authUser, setAuthUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [authError, setAuthError] = useState('');
  const registering = useRef(false);

  const clearAuthError = useCallback(() => setAuthError(''), []);

  useEffect(() => {
    if (!supabaseConfigured) return undefined;

    let active = true;
    let unsubProfile;
    let currentUid = null;

    const handleSession = (session) => {
      if (!active) return;
      const user = session?.user ?? null;
      if (user?.id === currentUid) return; // token refresh: same person, nothing to reload
      currentUid = user?.id ?? null;

      if (unsubProfile) {
        unsubProfile();
        unsubProfile = undefined;
      }
      setAuthUser(toAuthUser(user));

      if (registering.current) return;
      if (!user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      unsubProfile = subscribeProfile(
        user.id,
        (nextProfile) => {
          if (!active) return;
          setProfile(nextProfile);
          setAuthError('');
          setLoading(false);
        },
        (err) => {
          if (!active) return;
          setProfile(null);
          setAuthError(authService.friendlyError(err));
          setLoading(false);
        },
      );
    };

    void supabase.auth.getSession().then(({ data }) => handleSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => handleSession(session));

    return () => {
      active = false;
      sub.subscription.unsubscribe();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    setProfile(data.user ? await getProfile(data.user.id) : null);
  }, []);

  const register = useCallback(async (fn) => {
    registering.current = true;
    try {
      const uid = await fn();
      setProfile(await getProfile(uid));
      setAuthError('');
    } finally {
      registering.current = false;
    }
  }, []);

  const completeStudentProfile = useCallback(async (v) => {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) throw new Error('No signed-in account found.');
    await authService.completeStudentProfile(user, v);
    setProfile(await getProfile(user.id));
  }, []);

  const completeAdviserProfile = useCallback(async (v) => {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) throw new Error('No signed-in account found.');
    await authService.completeAdviserProfile(user, v);
    setProfile(await getProfile(user.id));
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setAuthError('');
    return authService.loginWithGoogle();
  }, []);

  const value = useMemo(
    () => ({
      authUser,
      profile,
      loading,
      needsOnboarding: Boolean(authUser && !profile && !loading),
      authError,
      clearAuthError,
      login: authService.login,
      loginWithGoogle,
      logout: async () => {
        await authService.logout();
        setProfile(null);
        setAuthUser(null);
        setAuthError('');
      },
      registerStudent: (v) => register(() => authService.registerStudent(v)),
      registerAdviser: (v) => register(() => authService.registerAdviser(v)),
      completeStudentProfile,
      completeAdviserProfile,
      refreshProfile,
    }),
    [
      authUser,
      profile,
      loading,
      authError,
      clearAuthError,
      loginWithGoogle,
      register,
      completeStudentProfile,
      completeAdviserProfile,
      refreshProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
