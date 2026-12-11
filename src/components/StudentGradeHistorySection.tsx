import { useMemo, useState } from 'react';
import { Plus, Trash2, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../hooks/useRealtime';
import { transmuteToPhGrade } from '../lib/grading';
import { friendlyError } from '../services/authService';
import {
  addStudentGradeEntry,
  deleteStudentGradeEntry,
  subscribeStudentGradeHistory,
} from '../services/gradeHistoryService';
import EmptyState from './EmptyState';
import ErrorNotice from './ErrorNotice';
import Spinner from './Spinner';
import { useToast } from './Toast';

function HistoryTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length || !payload[0]?.payload) return null;
  const row = payload[0].payload;
  const ph = transmuteToPhGrade(row.gradePercent);
  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-sm)',
        padding: '0.65rem 0.85rem',
        boxShadow: 'var(--shadow)',
        color: 'var(--text)',
        fontSize: '0.84rem',
        minWidth: 195,
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: '0.15rem' }}>{row.semester}</div>
      <div className="muted small" style={{ marginBottom: '0.4rem' }}>
        {row.courseCode}
      </div>
      <div className="row between" style={{ gap: '1rem' }}>
        <span className="muted">Grade</span>
        <strong className="mono">{row.gradePercent.toFixed(1)}%</strong>
      </div>
      <div className="row between" style={{ gap: '1rem', marginTop: '0.2rem' }}>
        <span className="muted">PH Equiv.</span>
        <strong className="mono">
          {row.phGrade || ph.grade} ({ph.remark})
        </strong>
      </div>
    </div>
  );
}

export default function StudentGradeHistorySection() {
  const { profile } = useAuth();
  const toast = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [semester, setSemester] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [gradePercent, setGradePercent] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const history = useRealtime(
    (onData, onError) => (profile?.uid ? subscribeStudentGradeHistory(profile.uid, onData, onError) : null),
    [profile?.uid],
    [],
  );

  const entries = history.data ?? [];

  const summary = useMemo(() => {
    if (!entries.length) {
      return { latest: null, mean: null, delta: null, highest: null };
    }
    const latest = entries[entries.length - 1];
    const prev = entries.length >= 2 ? entries[entries.length - 2] : null;
    const mean = Math.round((entries.reduce((s, e) => s + e.gradePercent, 0) / entries.length) * 10) / 10;
    const delta = prev ? Math.round((latest.gradePercent - prev.gradePercent) * 10) / 10 : null;
    const highest = Math.max(...entries.map((e) => e.gradePercent));
    return { latest, mean, delta, highest };
  }, [entries]);

  const handleAdd = async (e) => {
    e.preventDefault();
    setFormError('');
    const s = semester.trim();
    const c = courseCode.trim();
    const g = Number(gradePercent);

    if (s.length < 3) {
      setFormError('Enter a semester label (at least 3 characters, e.g. 1st Sem 2024-2025).');
      return;
    }
    if (c.length < 2) {
      setFormError('Enter a course or subject code (e.g. IT 311 or Capstone 1).');
      return;
    }
    if (gradePercent === '' || Number.isNaN(g) || g < 0 || g > 100) {
      setFormError('Enter a percentage grade between 0 and 100.');
      return;
    }

    setSaving(true);
    try {
      const nextOrder = entries.length ? Math.max(...entries.map((x) => x.orderIndex)) + 1 : 1;
      await addStudentGradeEntry(profile.uid, {
        semester: s,
        courseCode: c,
        gradePercent: g,
        orderIndex: nextOrder,
      });
      setSemester('');
      setCourseCode('');
      setGradePercent('');
      setFormOpen(false);
      toast.show('Semester grade added to your trend chart.', 'success');
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entryId) => {
    setDeletingId(entryId);
    try {
      await deleteStudentGradeEntry(profile.uid, entryId);
      toast.show('Semester grade entry removed.', 'success');
    } catch (err) {
      toast.show(friendlyError(err), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="card card-enter" aria-labelledby="grade-history-title" style={{ marginTop: '1.25rem' }}>
      <div className="row between" style={{ marginBottom: '0.75rem', gap: '0.75rem' }}>
        <div>
          <h2 id="grade-history-title" className="row" style={{ margin: 0, gap: '0.45rem' }}>
            <TrendingUp size={18} strokeWidth={1.75} className="muted" aria-hidden="true" />
            <span>Previous semester grade trends</span>
          </h2>
          <p className="muted small" style={{ margin: '0.2rem 0 0' }}>
            Track your academic and capstone progress across previous semesters. Only you and your adviser can view this record.
          </p>
        </div>

        <button
          type="button"
          className="btn secondary sm"
          onClick={() => {
            setFormOpen((v) => !v);
            setFormError('');
          }}
        >
          <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>{formOpen ? 'Close form' : 'Add semester grade'}</span>
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={handleAdd}
          noValidate
          style={{
            background: 'var(--surface-2)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.9rem',
            marginBottom: '1rem',
          }}
        >
          <div className="grade-history-form-grid">
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="gh-semester">Semester</label>
              <input
                id="gh-semester"
                type="text"
                maxLength={60}
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                placeholder="e.g. 2nd Sem 2024-2025"
              />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="gh-course">Subject / Course</label>
              <input
                id="gh-course"
                type="text"
                maxLength={24}
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                placeholder="e.g. Capstone 1"
              />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="gh-grade">Grade (0–100%)</label>
              <input
                id="gh-grade"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={gradePercent}
                onChange={(e) => setGradePercent(e.target.value)}
                placeholder="e.g. 91.5"
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button className="btn sm" type="submit" disabled={saving} style={{ width: '100%' }}>
                {saving ? 'Saving…' : 'Save entry'}
              </button>
            </div>
          </div>
          {formError && (
            <div className="error-msg" role="alert" style={{ marginTop: '0.55rem' }}>
              {formError}
            </div>
          )}
        </form>
      )}

      {history.error && <ErrorNotice message={history.error} onRetry={history.reload} />}

      {history.loading ? (
        <Spinner label="Loading semester grade history…" />
      ) : entries.length === 0 ? (
        <EmptyState icon={<TrendingUp size={22} strokeWidth={1.75} />}>
          <p style={{ marginBottom: '0.75rem' }}>
            No previous semester grades recorded yet. Add your prior semester or capstone course grades to visualize your progress trend.
          </p>
          {!formOpen && (
            <button type="button" className="btn secondary sm" onClick={() => setFormOpen(true)}>
              <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Record first semester</span>
            </button>
          )}
        </EmptyState>
      ) : (
        <>
          <div className="grade-kpi-grid" style={{ marginBottom: '1rem' }}>
            <div className="grade-kpi">
              <span className="muted small">Latest Grade</span>
              <strong className="mono">
                {summary.latest.gradePercent.toFixed(1)}% ({summary.latest.phGrade})
              </strong>
            </div>
            <div className="grade-kpi">
              <span className="muted small">Cumulative Mean</span>
              <strong className="mono">
                {summary.mean.toFixed(1)}% ({transmuteToPhGrade(summary.mean).grade})
              </strong>
            </div>
            <div className="grade-kpi">
              <span className="muted small">Recent Trend</span>
              <strong
                className="mono"
                style={{
                  color:
                    summary.delta === null
                      ? 'var(--text)'
                      : summary.delta >= 0
                        ? 'var(--success)'
                        : 'var(--danger)',
                }}
              >
                {summary.delta === null ? 'Baseline' : `${summary.delta >= 0 ? '+' : ''}${summary.delta.toFixed(1)}%`}
              </strong>
            </div>
            <div className="grade-kpi">
              <span className="muted small">Highest Semester</span>
              <strong className="mono">{summary.highest.toFixed(1)}%</strong>
            </div>
          </div>

          <div
            role="img"
            aria-label="Area chart displaying your previous semester grades and progress trend"
            style={{ width: '100%', height: 'clamp(210px, 32vw, 270px)', minWidth: 0 }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={entries} margin={{ top: 14, right: 16, left: -10, bottom: 8 }}>
                <defs>
                  <linearGradient id="studentGradeAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#810504" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#810504" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="semester"
                  tick={{ fill: 'var(--text)', fontSize: 12, fontWeight: 600 }}
                  axisLine={{ stroke: 'var(--border)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[60, 100]}
                  ticks={[60, 70, 75, 80, 90, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: 'var(--muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<HistoryTooltip />} />
                <ReferenceLine
                  y={75}
                  stroke="var(--danger)"
                  strokeDasharray="3 3"
                  strokeOpacity={0.55}
                  label={{
                    value: 'Passing 75%',
                    position: 'insideBottomRight',
                    fill: 'var(--danger)',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="gradePercent"
                  name="Semester grade"
                  stroke="#810504"
                  strokeWidth={2.5}
                  fill="url(#studentGradeAreaFill)"
                  dot={{ r: 4.5, fill: '#810504', stroke: '#ffffff', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#810504', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="table-wrap" style={{ marginTop: '1rem' }}>
            <table>
              <thead>
                <tr>
                  <th>Semester</th>
                  <th>Subject / Course</th>
                  <th className="num">Grade %</th>
                  <th className="num">PH Equiv.</th>
                  <th className="num">Action</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      <strong>{entry.semester}</strong>
                    </td>
                    <td className="muted">{entry.courseCode}</td>
                    <td className="num mono">{entry.gradePercent.toFixed(1)}%</td>
                    <td className="num mono">{entry.phGrade}</td>
                    <td className="num">
                      <button
                        type="button"
                        className="btn ghost sm"
                        disabled={deletingId === entry.id}
                        onClick={() => void handleDelete(entry.id)}
                        aria-label={`Delete ${entry.semester} grade entry`}
                      >
                        <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
