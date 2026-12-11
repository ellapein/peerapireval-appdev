import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import ErrorNotice from '../components/ErrorNotice';
import FormField from '../components/FormField';
import Spinner from '../components/Spinner';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { useAsync } from '../hooks/useAsync';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '../lib/deadline';
import { MAX_NAME, MAX_PROJECT } from '../lib/peer';
import { hasErrors, validateTeamForm } from '../lib/validation';
import { friendlyError } from '../services/authService';
import { createTeam, getTeam, updateTeam } from '../services/teamService';

export default function TeamFormPage() {
  const { profile } = useAuth();
  const { code: editCode } = useParams();
  const editing = Boolean(editCode);
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState({
    name: '',
    project: '',
    code: '',
    midtermDeadline: '',
    finalDeadline: '',
  });
  const [errors, setErrors] = useState<Record<string, any>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const existing = useAsync(() => (editCode ? getTeam(editCode) : Promise.resolve(null)), [editCode]);

  useEffect(() => {
    if (existing.data) {
      setForm({
        name: existing.data.name,
        project: existing.data.project,
        code: existing.data.code,
        midtermDeadline: toDateTimeLocalValue(existing.data.midtermDeadline),
        finalDeadline: toDateTimeLocalValue(existing.data.finalDeadline),
      });
    }
  }, [existing.data]);

  if (editing && existing.loading) return <Spinner label="Loading team details…" />;
  if (editing && (existing.error || !existing.data || existing.data.adviserId !== profile.uid)) {
    return <ErrorNotice message={existing.error ?? 'Team not found.'} />;
  }

  const set = (key) => (e) =>
    setForm((f) => ({
      ...f,
      [key]: key === 'code' ? e.target.value.toUpperCase() : e.target.value,
    }));

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    const v = validateTeamForm(form, !editing);
    setErrors(v);
    if (hasErrors(v)) return;
    setBusy(true);
    const payload = {
      ...form,
      midtermDeadline: fromDateTimeLocalValue(form.midtermDeadline),
      finalDeadline: fromDateTimeLocalValue(form.finalDeadline),
    };
    try {
      if (editing) await updateTeam(editCode, payload, { uid: profile.uid, name: profile.name });
      else await createTeam(profile.uid, payload, profile.name);
      toast.show(editing ? 'Team updated.' : 'Team created.', 'success');
      navigate('/adviser/teams');
    } catch (err) {
      const msg = friendlyError(err);
      if (msg === 'That team code is already used.') setErrors({ code: msg });
      else setFormError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 560, margin: '0 auto' }}>
      <p>
        <Link to="/adviser/teams" className="row" style={{ display: 'inline-flex', gap: '0.35rem' }}>
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Back to teams</span>
        </Link>
      </p>

      <section className="card">
        <h1>{editing ? 'Edit team' : 'New team'}</h1>
        <form onSubmit={submit} noValidate>
          <FormField label="Team name" error={errors.name}>
            {(p) => (
              <input
                {...p}
                type="text"
                maxLength={MAX_NAME}
                value={form.name}
                onChange={set('name')}
                placeholder="e.g. Team Charlie"
              />
            )}
          </FormField>

          <FormField label="Capstone project title" error={errors.project}>
            {(p) => (
              <input
                {...p}
                type="text"
                maxLength={MAX_PROJECT}
                value={form.project}
                onChange={set('project')}
                placeholder="e.g. Student Clearance System"
              />
            )}
          </FormField>

          <FormField
            label="Team code"
            hint={
              editing
                ? 'The code cannot be changed after the team is created.'
                : 'Students use this to join. 4–20 letters, numbers, and dashes.'
            }
            error={errors.code}
          >
            {(p) => (
              <input
                {...p}
                type="text"
                maxLength={20}
                value={form.code}
                onChange={set('code')}
                disabled={editing}
                autoCapitalize="characters"
                placeholder="e.g. CAP-CHARLIE"
              />
            )}
          </FormField>

          <FormField
            label="Midterm submission deadline"
            hint="Optional. Students see a live countdown timer on their dashboard."
            error={errors.midtermDeadline}
          >
            {(p) => (
              <div className="row" style={{ gap: '0.5rem' }}>
                <input
                  {...p}
                  type="datetime-local"
                  value={form.midtermDeadline}
                  onChange={set('midtermDeadline')}
                  style={{ flex: '1 1 220px' }}
                />
                {form.midtermDeadline && (
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => setForm((f) => ({ ...f, midtermDeadline: '' }))}
                  >
                    Clear
                  </button>
                )}
              </div>
            )}
          </FormField>

          <FormField
            label="Final submission deadline"
            hint="Optional. Shown on student dashboards when Final period is selected."
            error={errors.finalDeadline}
          >
            {(p) => (
              <div className="row" style={{ gap: '0.5rem' }}>
                <input
                  {...p}
                  type="datetime-local"
                  value={form.finalDeadline}
                  onChange={set('finalDeadline')}
                  style={{ flex: '1 1 220px' }}
                />
                {form.finalDeadline && (
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => setForm((f) => ({ ...f, finalDeadline: '' }))}
                  >
                    Clear
                  </button>
                )}
              </div>
            )}
          </FormField>

          {formError && (
            <div className="error-msg" role="alert" style={{ marginBottom: '0.75rem' }}>
              {formError}
            </div>
          )}

          <div className="row">
            <button className="btn" type="submit" disabled={busy}>
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Create team'}
            </button>
            <Link className="btn ghost" to="/adviser/teams">
              Cancel
            </Link>
          </div>
        </form>
      </section>
    </div>
  );
}
