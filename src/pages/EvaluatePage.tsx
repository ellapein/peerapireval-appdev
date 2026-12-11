import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, UserX } from 'lucide-react';
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import ErrorNotice from '../components/ErrorNotice';
import FormField from '../components/FormField';
import RatingInput from '../components/RatingInput';
import Spinner from '../components/Spinner';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { useAsync } from '../hooks/useAsync';
import { asTerm, CRITERIA, MAX_COMMENT, MIN_COMMENT, SCALE } from '../lib/peer';
import { average, round1 } from '../lib/stats';
import { hasErrors, validateEvaluation } from '../lib/validation';
import { friendlyError } from '../services/authService';
import { getWritten, saveEvaluation } from '../services/evaluationService';
import { getProfile } from '../services/userService';

export default function EvaluatePage() {
  const { profile } = useAuth();
  const { mateId = '' } = useParams();
  const [params] = useSearchParams();
  const term = asTerm(params.get('term'));
  const navigate = useNavigate();
  const toast = useToast();

  const [ratings, setRatings] = useState<Record<string, any>>({});
  const [strengths, setStrengths] = useState('');
  const [improvements, setImprovements] = useState('');
  const [errors, setErrors] = useState<Record<string, any>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const mate = useAsync(() => getProfile(mateId), [mateId]);
  const existing = useAsync(() => getWritten(profile.uid, mateId, term), [profile?.uid, mateId, term]);

  useEffect(() => {
    if (existing.loading) return;
    if (existing.data) {
      setRatings(existing.data.ratings);
      setStrengths(existing.data.strengths);
      setImprovements(existing.data.improvements);
    } else {
      setRatings({});
      setStrengths('');
      setImprovements('');
    }
    setErrors({});
    setSaveError('');
  }, [existing.loading, existing.data, mateId, term]);

  if (mate.loading || existing.loading) return <Spinner label="Loading evaluation form…" />;

  const m = mate.data;
  if (mate.error || !m || m.role !== 'student' || m.teamId !== profile.teamId || m.uid === profile.uid) {
    return (
      <div className="grid" style={{ marginTop: '1.5rem' }}>
        <EmptyState icon={<UserX size={22} strokeWidth={1.75} />}>
          <h1>Teammate not found</h1>
          <p>That student is not a member of your current team.</p>
          <Link className="btn" to="/dashboard">
            Back to dashboard
          </Link>
        </EmptyState>
      </div>
    );
  }

  const chosen = Object.values(ratings).filter((v) => typeof v === 'number');
  const overall = chosen.length ? round1(average(chosen)).toFixed(1) : '–';
  const editing = Boolean(existing.data);

  const counter = (text) => {
    const len = text.trim().length;
    return (
      <div className={`counter ${len >= MIN_COMMENT ? 'ok' : ''}`}>
        {len} / {MAX_COMMENT}
        {len < MIN_COMMENT ? ` (min ${MIN_COMMENT})` : ' · ready'}
      </div>
    );
  };

  const submit = (e) => {
    e.preventDefault();
    const v = validateEvaluation(ratings, strengths, improvements);
    setErrors(v);
    if (hasErrors(v)) {
      requestAnimationFrame(() =>
        document.querySelector('.invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      );
      return;
    }
    setConfirmOpen(true);
  };

  const save = async () => {
    setSaving(true);
    setSaveError('');
    try {
      await saveEvaluation({
        teamId: profile.teamId,
        term,
        evaluatorId: profile.uid,
        evaluateeId: m.uid,
        actorName: profile.name,
        evaluateeName: m.name,
        isEditing: editing,
        ratings,
        strengths,
        improvements,
      });
      toast.show(editing ? 'Evaluation updated.' : 'Evaluation submitted. Thank you for your feedback.', 'success');
      navigate(`/dashboard?term=${term}`);
    } catch (err) {
      setConfirmOpen(false);
      const msg = friendlyError(err);
      setSaveError(msg);
      toast.show(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <p>
        <Link to={`/dashboard?term=${term}`} className="row" style={{ display: 'inline-flex', gap: '0.35rem' }}>
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Back to dashboard</span>
        </Link>
      </p>

      <div className="page-head row">
        <Avatar name={m.name} photoUrl={m.photoUrl} size="lg" />
        <div>
          <h1 style={{ margin: 0 }}>
            {editing ? 'Edit' : 'Evaluate'} {m.name}
          </h1>
          <div className="row" style={{ gap: '0.5rem', marginTop: '0.35rem' }}>
            <Badge tone="info">{term} period</Badge>
            <span className="muted small">{m.projectRole}</span>
          </div>
        </div>
      </div>

      <div className="notice" style={{ marginBottom: '1.25rem' }}>
        <ShieldCheck className="ico" size={18} strokeWidth={1.75} aria-hidden="true" />
        <p>
          <strong>Be honest, specific, and constructive.</strong> Focus on concrete work and collaboration during this
          period. Your teammate will <em>never</em> see this evaluation—only your adviser will.
        </p>
      </div>

      {existing.error && <ErrorNotice message={existing.error} onRetry={existing.reload} />}

      <form className="card" onSubmit={submit} noValidate>
        <h2>1. Rate your teammate</h2>
        <p className="muted small">{SCALE.map((s) => `${s.value} = ${s.label}`).join(' · ')}</p>

        {CRITERIA.map((c) => (
          <RatingInput
            key={c.id}
            name={c.id}
            label={c.label}
            hint={c.hint}
            value={ratings[c.id]}
            error={errors[c.id]}
            onChange={(v) => {
              setRatings((r) => ({ ...r, [c.id]: v }));
              setErrors((er) => ({ ...er, [c.id]: '' }));
            }}
          />
        ))}

        <div className="score-box" aria-live="polite">
          <div className="num">{overall}</div>
          <div>
            <strong>Overall average</strong>
            <br />
            <span className="muted small tabular-nums">
              {chosen.length} of {CRITERIA.length} criteria rated
            </span>
          </div>
        </div>

        <h2 style={{ marginTop: '1.5rem' }}>2. Written feedback</h2>

        <FormField label="What did they do well?" hint="Share a specific example." error={errors.strengths}>
          {(p) => (
            <>
              <textarea
                {...p}
                value={strengths}
                maxLength={MAX_COMMENT}
                onChange={(e) => setStrengths(e.target.value)}
                placeholder="e.g. Finished the authentication flow ahead of schedule and helped review pull requests."
              />
              {counter(strengths)}
            </>
          )}
        </FormField>

        <FormField label="What could they improve?" hint="Suggest an actionable next step." error={errors.improvements}>
          {(p) => (
            <>
              <textarea
                {...p}
                value={improvements}
                maxLength={MAX_COMMENT}
                onChange={(e) => setImprovements(e.target.value)}
                placeholder="e.g. Please share status updates earlier in the team chat before sprint check-ins."
              />
              {counter(improvements)}
            </>
          )}
        </FormField>

        {hasErrors(errors) && Object.values(errors).some(Boolean) && (
          <div className="error-msg" role="alert">
            Please complete the highlighted items before submitting.
          </div>
        )}
        {saveError && (
          <div className="error-msg" role="alert">
            {saveError}
          </div>
        )}

        <div className="sticky-actions">
          <button className="btn" type="submit">
            {editing ? 'Save changes' : 'Submit evaluation'}
          </button>
          <Link className="btn ghost" to={`/dashboard?term=${term}`}>
            Cancel
          </Link>
        </div>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        busy={saving}
        title={editing ? 'Save your changes?' : 'Submit this evaluation?'}
        message={`Your overall rating for ${m.name} is ${overall}. Only your adviser can view this evaluation, and you can edit it later.`}
        confirmText={editing ? 'Save changes' : 'Submit'}
        onConfirm={save}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
