import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ratingBandDistribution } from '../lib/stats';
import Badge, { toneForScore } from './Badge';
import EmptyState from './EmptyState';
import ErrorNotice from './ErrorNotice';
import Spinner from './Spinner';

function colorForScore(score) {
  if (score === null) return 'var(--border)';
  if (score >= 4) return 'var(--success)';
  if (score >= 3) return 'var(--accent)';
  return 'var(--warn)';
}

function colorForTone(tone) {
  if (tone === 'done') return 'var(--success)';
  if (tone === 'info') return 'var(--accent)';
  return 'var(--warn)';
}

function TeamTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length || !payload[0]?.payload) return null;
  const item = payload[0].payload;
  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-sm)',
        padding: '0.65rem 0.8rem',
        boxShadow: 'var(--shadow)',
        color: 'var(--text)',
        fontSize: '0.84rem',
        maxWidth: 260,
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: '0.15rem' }}>{item.name}</div>
      <div className="muted small" style={{ marginBottom: '0.45rem' }}>
        {item.project}
      </div>
      <div className="row between" style={{ gap: '1rem' }}>
        <span className="muted">Average rating</span>
        <strong className="mono">{item.averageRating !== null ? `${item.averageRating.toFixed(1)} / 5.0` : 'No data'}</strong>
      </div>
      <div className="row between" style={{ gap: '1rem', marginTop: '0.2rem' }}>
        <span className="muted">Evaluations</span>
        <strong className="mono">{item.evaluationCount}</strong>
      </div>
    </div>
  );
}

function BandTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length || !payload[0]?.payload) return null;
  const bucket = payload[0].payload;
  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-sm)',
        padding: '0.65rem 0.8rem',
        boxShadow: 'var(--shadow)',
        color: 'var(--text)',
        fontSize: '0.84rem',
        maxWidth: 260,
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: '0.2rem' }}>
        {bucket.label} ({bucket.range})
      </div>
      <div className="row between" style={{ gap: '1rem' }}>
        <span className="muted">Teams in band</span>
        <strong className="mono">{bucket.teamCount}</strong>
      </div>
      {bucket.teams.length > 0 && (
        <div className="muted small" style={{ marginTop: '0.4rem' }}>
          {bucket.teams.join(', ')}
        </div>
      )}
    </div>
  );
}

export default function TeamRatingsChart({
  summary,
  term,
  activeTeamCode,
  onSelectTeam,
  loading = false,
  error = null,
  onRetry,
}) {
  const [mode, setMode] = useState('teams');

  const teamData = summary.teams.map((t) => ({
    ...t,
    plotValue: t.averageRating ?? 0,
    shortLabel: t.name.length > 18 ? `${t.name.slice(0, 16)}…` : t.name,
  }));

  const bandData = ratingBandDistribution(summary.teams);

  return (
    <section className="card card-enter" aria-labelledby="class-trends-title" style={{ marginBottom: '1.25rem' }}>
      <div className="row between" style={{ marginBottom: '0.65rem' }}>
        <div>
          <h2 id="class-trends-title" style={{ margin: 0 }}>
            Class performance trends
          </h2>
          <p className="muted small" style={{ margin: '0.2rem 0 0' }}>
            {mode === 'teams'
              ? `Average peer rating across your teams in ${term}. Click any team bar to view its detailed breakdown.`
              : `Distribution of rated teams across 1–5 performance tiers in ${term}.`}
          </p>
        </div>

        <div className="row">
          <Badge tone={toneForScore(summary.classAverage)}>
            <span>Class avg:</span>
            <span className="mono">{summary.classAverage !== null ? summary.classAverage.toFixed(1) : '—'}</span>
          </Badge>
          <div className="segmented no-print" role="group" aria-label="Chart view mode">
            <button
              type="button"
              aria-pressed={mode === 'teams'}
              onClick={() => setMode('teams')}
            >
              By team
            </button>
            <button
              type="button"
              aria-pressed={mode === 'bands'}
              onClick={() => setMode('bands')}
            >
              Rating distribution
            </button>
          </div>
        </div>
      </div>

      <div className="metric-strip" style={{ marginBottom: '1rem' }}>
        <span>
          Teams rated:{' '}
          <strong>
            {summary.ratedTeamsCount}/{summary.teams.length}
          </strong>
        </span>
        <span>
          Total evaluations: <strong>{summary.totalEvaluations}</strong>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--success)', display: 'inline-block' }}
          />
          Strong (&ge; 4.0)
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--accent)', display: 'inline-block' }}
          />
          Satisfactory (3.0–3.9)
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--warn)', display: 'inline-block' }}
          />
          Needs support (&lt; 3.0)
        </span>
      </div>

      {error && <ErrorNotice message={error} onRetry={onRetry} />}

      {loading ? (
        <Spinner label="Loading class performance chart…" />
      ) : summary.totalEvaluations === 0 ? (
        <EmptyState icon={<BarChart3 size={22} strokeWidth={1.75} />}>
          No evaluations have been submitted across your teams for {term} yet. Once students evaluate their teammates,
          team rating trends will appear here.
        </EmptyState>
      ) : mode === 'teams' ? (
        <div
          role="img"
          aria-label={`Bar chart comparing average peer evaluation ratings across ${summary.teams.length} teams in ${term}`}
          style={{ width: '100%', height: 'clamp(230px, 36vw, 290px)' }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={teamData} margin={{ top: 14, right: 12, left: -16, bottom: 8 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="shortLabel"
                tick={{ fill: 'var(--muted)', fontSize: 12 }}
                axisLine={{ stroke: 'var(--border)' }}
                tickLine={false}
                interval={0}
              />
              <YAxis
                domain={[0, 5]}
                ticks={[0, 1, 2, 3, 4, 5]}
                tick={{ fill: 'var(--muted)', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<TeamTooltip />} cursor={{ fill: 'var(--surface-2)', opacity: 0.6 }} />
              {summary.classAverage !== null && (
                <ReferenceLine
                  y={summary.classAverage}
                  stroke="var(--primary)"
                  strokeDasharray="4 4"
                  label={{
                    value: `Class avg ${summary.classAverage.toFixed(1)}`,
                    position: 'insideTopRight',
                    fill: 'var(--primary)',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
              )}
              <Bar
                dataKey="plotValue"
                name="Average rating"
                radius={[6, 6, 0, 0]}
                maxBarSize={56}
                cursor="pointer"
                onClick={(entry) => {
                  const datum = entry?.payload ?? entry;
                  if (datum?.code) onSelectTeam(datum.code);
                }}
              >
                {teamData.map((entry) => {
                  const isActive = entry.code === activeTeamCode;
                  return (
                    <Cell
                      key={entry.code}
                      fill={colorForScore(entry.averageRating)}
                      stroke={isActive ? 'var(--text)' : 'transparent'}
                      strokeWidth={isActive ? 2 : 0}
                    />
                  );
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div
          role="img"
          aria-label={`Bar chart showing the distribution of team average ratings across performance bands in ${term}`}
          style={{ width: '100%', height: 'clamp(230px, 36vw, 290px)' }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bandData} margin={{ top: 14, right: 12, left: -16, bottom: 8 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="range"
                tick={{ fill: 'var(--muted)', fontSize: 12 }}
                axisLine={{ stroke: 'var(--border)' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: 'var(--muted)', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<BandTooltip />} cursor={{ fill: 'var(--surface-2)', opacity: 0.6 }} />
              <Bar dataKey="teamCount" name="Teams" radius={[6, 6, 0, 0]} maxBarSize={64}>
                {bandData.map((bucket) => (
                  <Cell key={bucket.id} fill={colorForTone(bucket.tone)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
