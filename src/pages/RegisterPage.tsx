import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Circle, GraduationCap, Info, ShieldCheck, UserCheck } from 'lucide-react';
import AuthShell from '../components/AuthShell';
import FormField from '../components/FormField';
import PasswordInput from '../components/PasswordInput';
import { useAuth } from '../context/AuthContext';
import { MAX_NAME } from '../lib/peer';
import { evaluatePasswordStrength, hasErrors, validateRegister } from '../lib/validation';
import { friendlyError } from '../services/authService';

export default function RegisterPage() {
  const {
    authUser,
    profile,
    loading,
    needsOnboarding,
    authError,
    clearAuthError,
    registerStudent,
    registerAdviser,
    loginWithGoogle,
  } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState('student');
  const [form, setForm] = useState({
    name: '',
    studentId: '',
    teamCode: '',
    email: '',
    password: '',
    confirm: '',
  });
  const [errors, setErrors] = useState<Record<string, any>>({});
  const [formError, setFormError] = useState('');
  const [methodDisabled, setMethodDisabled] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!loading && authUser) {
    return <Navigate to={needsOnboarding || !profile ? '/complete-profile' : '/workspace'} replace />;
  }

  const activeError = formError || authError;
  const passwordStrength = evaluatePasswordStrength(form.password);

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    clearAuthError();
    setMethodDisabled(false);
    const v = validateRegister({ role, ...form });
    setErrors(v);
    if (hasErrors(v)) return;
    setBusy(true);
    try {
      if (role === 'student') {
        await registerStudent({
          name: form.name,
          studentId: form.studentId,
          teamCode: form.teamCode,
          email: form.email,
          password: form.password,
        });
      } else {
        await registerAdviser({
          name: form.name,
          email: form.email,
          password: form.password,
        });
      }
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

  const googleSignUp = async () => {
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

  return (
    <AuthShell>
      <form className="auth-form" onSubmit={submit} noValidate aria-labelledby="register-title">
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

        <h2 id="register-title">Create your account</h2>

        <button className="btn primary-action block" type="button" disabled={busy} onClick={googleSignUp}>
          {busy ? 'Connecting to Google…' : 'Continue with Google'}
        </button>
        <p className="muted small center" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
          Recommended — sign in with Google, then select Student or Adviser on the next step.
        </p>

        <div className="divider-line">
          <span>or register with email</span>
        </div>

        {methodDisabled && (
          <div className="notice warn" role="alert" style={{ marginBottom: '1rem' }}>
            <Info className="ico" size={18} strokeWidth={1.75} aria-hidden="true" />
            <div>
              <p style={{ marginBottom: '0.5rem' }}>
                <strong>Email/Password registration is not enabled in Supabase yet.</strong> Use{' '}
                <strong>Continue with Google</strong> above to create your account immediately, or enable{' '}
                <strong>Email/Password</strong> under <em>Authentication &gt; Providers</em> in the Supabase dashboard.
              </p>
              <button type="button" className="btn primary-action sm" disabled={busy} onClick={googleSignUp}>
                Continue with Google instead
              </button>
            </div>
          </div>
        )}

        <div className="field">
          <span className="label" id="role-label">
            I am a…
          </span>
          <div className="segmented" role="group" aria-labelledby="role-label">
            <button type="button" aria-pressed={role === 'student'} onClick={() => setRole('student')}>
              <GraduationCap size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Student</span>
            </button>
            <button type="button" aria-pressed={role === 'adviser'} onClick={() => setRole('adviser')}>
              <UserCheck size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Adviser</span>
            </button>
          </div>
        </div>

        <FormField label="Full name" error={errors.name}>
          {(p) => (
            <input
              {...p}
              type="text"
              maxLength={MAX_NAME}
              value={form.name}
              onChange={set('name')}
              autoComplete="name"
              placeholder="e.g. Juan Dela Cruz"
            />
          )}
        </FormField>

        {role === 'student' && (
          <>
            <FormField label="Student ID" error={errors.studentId}>
              {(p) => (
                <input
                  {...p}
                  type="text"
                  maxLength={16}
                  value={form.studentId}
                  onChange={set('studentId')}
                  placeholder="e.g. 2023-0105"
                />
              )}
            </FormField>
            <FormField label="Team code" hint="Ask your adviser or team leader." error={errors.teamCode}>
              {(p) => (
                <input
                  {...p}
                  type="text"
                  maxLength={20}
                  value={form.teamCode}
                  onChange={(e) => setForm((f) => ({ ...f, teamCode: e.target.value.toUpperCase() }))}
                  autoCapitalize="characters"
                  placeholder="e.g. CAP-ALPHA"
                />
              )}
            </FormField>
          </>
        )}

        {role === 'adviser' && (
          <div className="notice warn" style={{ marginBottom: '1rem' }}>
            <ShieldCheck className="ico" size={18} strokeWidth={1.75} aria-hidden="true" />
            <p>Adviser accounts work only for emails approved by the administrator or an existing adviser.</p>
          </div>
        )}

        <FormField label="Email" error={errors.email}>
          {(p) => (
            <input
              {...p}
              type="email"
              value={form.email}
              onChange={set('email')}
              autoComplete="email"
              placeholder="you@sorsu.edu.ph"
            />
          )}
        </FormField>

        <FormField
          label="Password"
          hint="8+ characters with uppercase, lowercase, number, and symbol"
          error={errors.password}
        >
          {(p) => (
            <>
              <PasswordInput
                {...p}
                value={form.password}
                onChange={set('password')}
                autoComplete="new-password"
              />
              <div className="pw-strength" aria-live="polite">
                <div className="pw-strength-head">
                  <span>
                    Password strength:{' '}
                    <strong>{form.password ? passwordStrength.label : 'Not entered'}</strong>
                  </span>
                  <span className="mono muted">{passwordStrength.passedCount}/5</span>
                </div>
                <div
                  className="pw-strength-track"
                  role="progressbar"
                  aria-label="Password security strength"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={passwordStrength.percent}
                >
                  <span
                    className={`pw-strength-fill ${passwordStrength.tone}`}
                    style={{ width: `${passwordStrength.percent}%` }}
                  />
                </div>
                <ul className="pw-rules">
                  <li className={passwordStrength.checks.minLength ? 'ok' : undefined}>
                    {passwordStrength.checks.minLength ? (
                      <CheckCircle2 size={13} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Circle size={13} strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>At least 8 characters</span>
                  </li>
                  <li className={passwordStrength.checks.uppercase ? 'ok' : undefined}>
                    {passwordStrength.checks.uppercase ? (
                      <CheckCircle2 size={13} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Circle size={13} strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>Uppercase letter (A–Z)</span>
                  </li>
                  <li className={passwordStrength.checks.lowercase ? 'ok' : undefined}>
                    {passwordStrength.checks.lowercase ? (
                      <CheckCircle2 size={13} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Circle size={13} strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>Lowercase letter (a–z)</span>
                  </li>
                  <li className={passwordStrength.checks.number ? 'ok' : undefined}>
                    {passwordStrength.checks.number ? (
                      <CheckCircle2 size={13} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Circle size={13} strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>Number (0–9)</span>
                  </li>
                  <li className={passwordStrength.checks.symbol ? 'ok' : undefined}>
                    {passwordStrength.checks.symbol ? (
                      <CheckCircle2 size={13} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Circle size={13} strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>Symbol (!@#$…)</span>
                  </li>
                </ul>
              </div>
            </>
          )}
        </FormField>

        <FormField label="Confirm password" error={errors.confirm}>
          {(p) => (
            <PasswordInput
              {...p}
              value={form.confirm}
              onChange={set('confirm')}
              autoComplete="new-password"
            />
          )}
        </FormField>

        {activeError && !methodDisabled && (
          <div className="error-msg" role="alert" style={{ marginBottom: '0.75rem' }}>
            {activeError}
          </div>
        )}

        <button className="btn secondary block" type="submit" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account with email'}
        </button>

        <p className="center small" style={{ marginTop: '1.25rem', marginBottom: 0 }}>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </AuthShell>
  );
}
