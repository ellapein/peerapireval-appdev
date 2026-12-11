import { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LOW_SCORE_THRESHOLD } from '../lib/stats';
import Badge, { toneForScore } from './Badge';
import EmptyState from './EmptyState';
import ErrorNotice from './ErrorNotice';
import Spinner from './Spinner';

const TEAM_COLORS = [
  '#0f766e',
  '#1d4ed8',
  '#b45309',
  '#7c3aed',
  '#0369a1',
  '#15803d',
  '#be123c',
  '#4f46e5',
];

function formatDelta(delta) {
  if (delta === null || delta === undefined) return 'Pending Final';
  if (delta > 0) return `+${delta.toFixed(1)}`;
  if (delta < 0) return `${delta.toFixed(1)}`;
  return '0.0';
}

function deltaTone(delta) {
  if (delta === null || delta === undefined) return 'neutral';
  if (delta > 0) return 'done';
  if (delta < 0) return 'warn';
  return 'info';
}

function TrendTooltip({ active, payload, label }: { active?: boolean; payload?: any[]; label?: any }) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  const visibleEntries = payload.filter((entry) => entry.value !== null && entry.value !== undefined);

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
        minWidth: 210,
        maxWidth: 290,
      }}
    >
      <div className="row between" style={{ gap: '0.75rem', marginBottom: '0.35rem' }}>
        <strong>{label} Period</strong>
        <span className="small muted tabular-nums">
          {point?.evaluationCount ?? 0} eval{(point?.evaluationCount ?? 0) === 1 ? '' : 's'}
        </span>
      </div>

      {visibleEntries.length === 0 ? (
        <div className="muted small">No evaluations recorded in {label}.</div>
      ) : (
        <div className="stack" style={{ gap: '0.28rem' }}>
          {visibleEntries.map((entry) => (
            <div key={entry.dataKey} className="row between" style={{ gap: '0.9rem' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '999px',
                    background: entry.color,
                    flexShrink: 0,
                  }}
                />
                <span className="muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {entry.name}
                </span>
              </span>
              <strong className="mono" style={{ flexShrink: 0 }}>
                {Number(entry.value).toFixed(1)} / 5.0
              </strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function TeamTrendLineChart({
  trend,
  activeTeamCode,
  onSelectTeam,
  loading = false,
  error = null,
  onRetry,
}) {
  const [scope, setScope] = useState('all');

  const activeTeamTrend = trend.teams.find((t) => t.code === activeTeamCode) ?? trend.teams[0] ?? null;
  const plottedTeams =
    scope === 'selected' && activeTeamTrend ? [activeTeamTrend] : trend.teams;

  const badgeValue =
    scope === 'selected' && activeTeamTrend
      ? activeTeamTrend.delta
      : trend.classDelta;
  const badgeLabel =
    scope === 'selected' && activeTeamTrend
      ? `${activeTeamTrend.name} change:`
      : 'Class change:';

  return (
    <section className="card card-enter" aria-labelledby="temporal-trend-title" style={{ marginBottom: '1.25rem' }}>
      <div className="row between" style={{ marginBottom: '0.65rem' }}>
        <div style={{ minWidth: 0 }}>
          <h2 id="temporal-trend-title" style={{ margin: 0 }}>
            Rating trends over time
          </h2>
          <p className="muted small" style={{ margin: '0.2rem 0 0' }}>
            {scope === 'all'
              ? 'Average peer rating trajectory from Midterm to Final across teams and overall class average.'
              : `Comparing ${activeTeamTrend?.name ?? 'selected team'} against the class average across evaluation periods.`}
          </p>
        </div>

        <div className="row">
          {badgeValue !== null ? (
            <Badge tone={deltaTone(badgeValue)}>
              <span>{badgeLabel}</span>
              <span className="mono">{formatDelta(badgeValue)}</span>
            </Badge>
          ) : (
            <Badge tone={toneForScore(activeTeamTrend?.latestAverage ?? null)}>
              <span>Latest:</span>
              <span className="mono">
                {activeTeamTrend?.latestAverage !== null && activeTeamTrend?.latestAverage !== undefined
                  ? activeTeamTrend.latestAverage.toFixed(1)
                  : '—'}
              </span>
            </Badge>
          )}

          <div className="segmented no-print" role="group" aria-label="Trend series scope">
            <button
              type="button"
              aria-pressed={scope === 'all'}
              onClick={() => setScope('all')}
            >
              All teams
            </button>
            <button
              type="button"
              aria-pressed={scope === 'selected'}
              onClick={() => setScope('selected')}
              disabled={!activeTeamTrend}
            >
              Selected vs class
            </button>
          </div>
        </div>
      </div>

      <div className="metric-strip" style={{ marginBottom: '1rem' }}>
        <span>
          Periods with data:{' '}
          <strong className="tabular-nums">
            {trend.ratedPeriodsCount}/{trend.totalPeriodsCount}
          </strong>
        </span>
        <span>
          Class progression:{' '}
          <strong className="mono">{formatDelta(trend.classDelta)}</strong>
        </span>
        {activeTeamTrend && (
          <span>
            {activeTeamTrend.name}:{' '}
            <strong className="mono">{formatDelta(activeTeamTrend.delta)}</strong>
          </span>
        )}
      </div>

      {error && <ErrorNotice message={error} onRetry={onRetry} />}

      {loading ? (
        <Spinner label="Loading evaluation trends over time…" />
      ) : !trend.hasAnyEvaluations ? (
        <EmptyState icon={<TrendingUp size={22} strokeWidth={1.75} />}>
          No evaluations have been submitted across any period yet. As Midterm and Final evaluations arrive, temporal
          progress lines will appear here.
        </EmptyState>
      ) : (
        <>
          <div
            role="img"
            aria-label="Line chart showing average team ratings and class average across Midterm and Final evaluation periods"
            style={{ width: '100%', height: 'clamp(240px, 38vw, 310px)', minWidth: 0 }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend.points} margin={{ top: 16, right: 20, left: -14, bottom: 8 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="period"
                  padding={{ left: 40, right: 40 }}
                  tick={{ fill: 'var(--muted)', fontSize: 12 }}
                  axisLine={{ stroke: 'var(--border)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 5]}
                  ticks={[0, 1, 2, 3, 4, 5]}
                  tick={{ fill: 'var(--muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<TrendTooltip />} />
                <Legend wrapperStyle={{ fontSize: '0.8rem', paddingTop: '0.35rem' }} />
                <ReferenceLine
                  y={LOW_SCORE_THRESHOLD}
                  stroke="var(--danger)"
                  strokeDasharray="3 3"
                  strokeOpacity={0.55}
                  label={{
                    value: `Attention (${LOW_SCORE_THRESHOLD.toFixed(1)})`,
                    position: 'insideBottomRight',
                    fill: 'var(--danger)',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="classAverage"
                  name="Class average"
                  stroke="var(--primary)"
                  strokeWidth={2.75}
                  strokeDasharray="6 4"
                  dot={{ r: 5, fill: 'var(--primary)', stroke: 'var(--surface)', strokeWidth: 2 }}
                  activeDot={{ r: 7 }}
                  connectNulls={false}
                />
                {plottedTeams.map((team, idx) => {
                  const isActive = team.code === activeTeamCode;
                  const strokeColor = TEAM_COLORS[idx % TEAM_COLORS.length];
                  return (
                    <Line
                      key={team.code}
                      type="monotone"
                      dataKey={team.seriesKey}
                      name={team.name}
                      stroke={strokeColor}
                      strokeWidth={isActive ? 3 : 1.85}
                      strokeOpacity={scope === 'all' && activeTeamCode && !isActive ? 0.72 : 1}
                      dot={{
                        r: isActive ? 5 : 4,
                        fill: strokeColor,
                        stroke: 'var(--surface)',
                        strokeWidth: 1.5,
                        cursor: onSelectTeam ? 'pointer' : 'default',
                      }}
                      activeDot={{
                        r: 7,
                        cursor: onSelectTeam ? 'pointer' : 'default',
                        onClick: () => {
                          if (onSelectTeam) onSelectTeam(team.code);
                        },
                      }}
                      connectNulls={false}
                    />
                  );
                })}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {trend.ratedPeriodsCount < trend.totalPeriodsCount && (
            <p className="muted small" style={{ margin: '0.6rem 0 0' }}>
              Final period points will connect automatically once Final evaluations are submitted.
            </p>
          )}
        </>
      )}
    </section>
  );
}
