import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, GraduationCap, LogOut, ShieldCheck, UserCheck } from 'lucide-react';
import AuthShell from '../components/AuthShell';
import FormField from '../components/FormField';
import Spinner from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import { MAX_NAME } from '../lib/peer';
import { hasErrors, validateGoogleOnboarding } from '../lib/validation';
import { friendlyError } from '../services/authService';

const BOOTSTRAP_ADVISER_EMAILS = new Set(['rachelle-ann.goyal@sorsu.edu.ph', 'adviser@sorsu.edu.ph']);

export default function CompleteProfilePage() {
  const { authUser, profile, loading, completeStudentProfile, completeAdviserProfile, logout } = useAuth();
  const navigate = useNavigate();

  const authEmail = (authUser?.email ?? '').trim().toLowerCase();
  const isKnownAdviser = BOOTSTRAP_ADVISER_EMAILS.has(authEmail);

  const [role, setRole] = useState(isKnownAdviser ? 'adviser' : 'student');
  const [name, setName] = useState(authUser?.displayName ?? '');
  const [studentId, setStudentId] = useState('');
  const [teamCode, setTeamCode] = useState('');
  const [errors, setErrors] = useState<Record<string, any>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (authUser?.displayName && !name) {
      setName(authUser.displayName);
    }
    if (isKnownAdviser) {
      setRole('adviser');
    }
  }, [authUser?.displayName, isKnownAdviser, name]);

  if (loading) return <Spinner label="Checking your account…" />;
  if (!authUser) return <Navigate to="/login" replace />;
  if (profile) return <Navigate to="/workspace" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    const v = validateGoogleOnboarding({ role, name, studentId, teamCode });
    setErrors(v);
    if (hasErrors(v)) return;
    setBusy(true);
    try {
      if (role === 'student') {
        await completeStudentProfile({ name, studentId, teamCode });
      } else {
        await completeAdviserProfile({ name });
      }
      navigate('/workspace');
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <form className="auth-form" onSubmit={submit} noValidate aria-labelledby="onboard-title">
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

        <h2 id="onboard-title">Complete your profile</h2>
        <p className="muted small center" style={{ marginTop: '-0.75rem', marginBottom: '1.25rem' }}>
          Signed in as <strong>{authUser.email}</strong>
        </p>

        <div className="field">
          <span className="label" id="onboard-role-label">
            I am a…
          </span>
          <div className="segmented" role="group" aria-labelledby="onboard-role-label">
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
              value={name}
              onChange={(e) => setName(e.target.value)}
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
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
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
                  value={teamCode}
                  onChange={(e) => setTeamCode(e.target.value.toUpperCase())}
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
            <p>Adviser accounts require an approved adviser email address.</p>
          </div>
        )}

        {formError && (
          <div className="error-msg" role="alert" style={{ marginBottom: '0.75rem' }}>
            {formError}
          </div>
        )}

        <button className="btn primary-action block" type="submit" disabled={busy}>
          {busy ? 'Saving profile…' : 'Continue to PeerApirEval'}
        </button>

        <div className="center" style={{ marginTop: '1rem' }}>
          <button
            type="button"
            className="link-btn"
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
          >
            <LogOut size={14} strokeWidth={1.75} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} aria-hidden="true" />
            Use a different account
          </button>
        </div>
      </form>
    </AuthShell>
  );
}
