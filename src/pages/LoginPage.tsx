import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Info } from 'lucide-react';
import AuthShell from '../components/AuthShell';
import FormField from '../components/FormField';
import PasswordInput from '../components/PasswordInput';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { EMAIL_REGEX, hasErrors, validateLogin } from '../lib/validation';
import { friendlyError, sendResetEmail } from '../services/authService';

const REMEMBERED_EMAIL_KEY = 'peerapireval_remembered_email';

function readRememberedEmail() {
  try {
    return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? '';
  } catch {
    return '';
  }
}

function writeRememberedEmail(value) {
  try {
    const clean = value.trim().toLowerCase();
    if (clean) {
      window.localStorage.setItem(REMEMBERED_EMAIL_KEY, clean);
    } else {
      window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
    }
  } catch {
    // ignore storage errors in restricted environments
  }
}

export default function LoginPage() {
  const { authUser, profile, loading, needsOnboarding, authError, clearAuthError, login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [email, setEmail] = useState(() => readRememberedEmail());
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(() => Boolean(readRememberedEmail()));
  const [errors, setErrors] = useState<Record<string, any>>({});
  const [formError, setFormError] = useState('');
  const [methodDisabled, setMethodDisabled] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!loading && authUser) {
    return <Navigate to={needsOnboarding || !profile ? '/complete-profile' : '/workspace'} replace />;
  }

  const activeError = formError || authError;

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    clearAuthError();
    setMethodDisabled(false);
    const v = validateLogin(email, password);
    setErrors(v);
    if (hasErrors(v)) return;
    setBusy(true);
    try {
      await login(email, password);
      writeRememberedEmail(rememberMe ? email : '');
      navigate('/workspace');
    } catch (err) {
      const code = err?.code ?? '';
      if (code === 'email_provider_disabled') {
        setMethodDisabled(true);
      }
      setFormError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const googleSignIn = async () => {
    setFormError('');
    clearAuthError();
    setMethodDisabled(false);
    setBusy(true);
    try {
      const user = await loginWithGoogle();
      if (user) {
        navigate('/workspace');
      }
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    setFormError('');
    clearAuthError();
    setMethodDisabled(false);
    if (!EMAIL_REGEX.test(email.trim())) {
      setErrors({ email: 'Type your email address above first, then click "Forgot password?".' });
      return;
    }
    setErrors({});
    try {
      await sendResetEmail(email);
    } catch {
      /* show the same message either way so we never reveal which emails are registered */
    }
    toast.show('If that email is registered, a password-reset link has been sent.', 'success');
  };

  const handleRememberChange = (e) => {
    const checked = e.target.checked;
    setRememberMe(checked);
    if (!checked) {
      writeRememberedEmail('');
    } else if (email.trim()) {
      writeRememberedEmail(email);
    }
  };

  return (
    <AuthShell orbitLogo>
      <form className="auth-form" onSubmit={submit} noValidate aria-labelledby="login-title">
        <div style={{ marginBottom: '0.75rem' }}>
          <Link
            to="/"
            className="small"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', textDecoration: 'none', fontWeight: 600 }}
          >
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Back to Landing Page</span>
          </Link>
        </div>

        <h2 id="login-title">Sign In</h2>

        <button className="btn primary-action block" type="button" disabled={busy} onClick={googleSignIn}>
          {busy ? 'Connecting to Google…' : 'Continue with Google'}
        </button>
        <p className="muted small center" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
          Recommended — uses your Google or SorSU account without extra setup.
        </p>

        <div className="divider-line">
          <span>or sign in with email</span>
        </div>

        {methodDisabled && (
          <div className="notice warn" role="alert" style={{ marginBottom: '1rem' }}>
            <Info className="ico" size={18} strokeWidth={1.75} aria-hidden="true" />
            <div>
              <p style={{ marginBottom: '0.5rem' }}>
                <strong>Email/Password sign-in is not enabled in Supabase yet.</strong> Use{' '}
                <strong>Continue with Google</strong> above to sign in immediately, or enable{' '}
                <strong>Email/Password</strong> in your Supabase dashboard under{' '}
                <em>Authentication &gt; Providers</em>.
              </p>
              <button type="button" className="btn primary-action sm" disabled={busy} onClick={googleSignIn}>
                Continue with Google instead
              </button>
            </div>
          </div>
        )}

        <FormField label="Email" error={errors.email}>
          {(p) => (
            <input
              {...p}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="you@sorsu.edu.ph"
            />
          )}
        </FormField>

        <div className="field">
          <div className="label-row">
            <label htmlFor="login-password">Password</label>
            <button type="button" className="link-btn" onClick={forgot}>
              Forgot password?
            </button>
          </div>
          <PasswordInput
            id="login-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            aria-invalid={errors.password ? true : undefined}
          />
          {errors.password && <div className="error-msg">{errors.password}</div>}
        </div>

        <div className="remember-row">
          <label className="remember-check" htmlFor="login-remember">
            <input
              id="login-remember"
              type="checkbox"
              checked={rememberMe}
              onChange={handleRememberChange}
            />
            <span>Remember me</span>
          </label>
        </div>

        {activeError && !methodDisabled && (
          <div className="error-msg" role="alert" style={{ marginBottom: '0.75rem' }}>
            {activeError}
          </div>
        )}

        <button className="btn secondary block" type="submit" disabled={busy}>
          {busy ? 'Logging in…' : 'Login'}
        </button>

        <p className="center small" style={{ marginTop: '1.15rem', marginBottom: 0 }}>
          New here? <Link to="/register">Create an account</Link>
        </p>
      </form>
    </AuthShell>
  );
}
