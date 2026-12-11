import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import FormField from '../components/FormField';
import { supabase } from '../lib/supabase';
import { friendlyError, updatePassword } from '../services/authService';

/** Opened from the link in the password-reset email. Supabase signs the user in with a short-lived session. */
export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setReady(Boolean(session)));
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('The two passwords do not match.');
    setBusy(true);
    try {
      await updatePassword(password);
      setDone(true);
      setTimeout(() => navigate('/workspace'), 1500);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <form className="auth-form" onSubmit={submit} noValidate>
        <h2>Set a new password</h2>
        {!ready && (
          <p className="muted small">
            This link is invalid or has expired. Go back to <Link to="/login">Sign In</Link> and use “Forgot password?”
            again.
          </p>
        )}
        {ready && !done && (
          <>
            <FormField label="New password">
              {(f) => (
                <input {...f} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              )}
            </FormField>
            <FormField label="Confirm new password" error={error}>
              {(f) => (
                <input {...f} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              )}
            </FormField>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save new password'}
            </button>
          </>
        )}
        {done && <p role="status">Password updated. Taking you to your workspace…</p>}
      </form>
    </AuthShell>
  );
}
