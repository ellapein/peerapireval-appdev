import { useState } from 'react';
import { CheckCircle2, Clock, Users } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Badge from './Badge';
import EmptyState from './EmptyState';
import ErrorNotice from './ErrorNotice';
import Spinner from './Spinner';

function colorForCompletion(item) {
  if (item.expected === 0) return 'var(--border)';
  if (item.percent >= 100) return 'var(--success)';
  if (item.percent >= 50) return 'var(--accent)';
  return 'var(--warn)';
}

function toneForCompletion(percent, hasExpected) {
  if (!hasExpected) return 'neutral';
  if (percent >= 100) return 'done';
  if (percent >= 50) return 'info';
  return 'todo';
}

function CompletionTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length || !payload[0]?.payload) return null;
  const item = payload[0].payload;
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
        maxWidth: 270,
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: '0.15rem' }}>{item.name}</div>
      <div className="muted small" style={{ marginBottom: '0.45rem' }}>
        {item.project}
      </div>
      <div className="row between" style={{ gap: '1rem' }}>
        <span className="muted">Completion rate</span>
        <strong className="mono">{item.expected > 0 ? `${item.percent}%` : 'Needs 2+ members'}</strong>
      </div>
      <div className="row between" style={{ gap: '1rem', marginTop: '0.2rem' }}>
        <span className="muted">Submitted</span>
        <strong className="mono">
          {item.given} / {item.expected}
        </strong>
      </div>
      <div className="row between" style={{ gap: '1rem', marginTop: '0.2rem' }}>
        <span className="muted">Team members</span>
        <strong className="mono">{item.memberCount}</strong>
      </div>
    </div>
  );
}

export default function TeamCompletionChart({
  summary,
  term,
  activeTeamCode,
  onSelectTeam,
  loading = false,
  error = null,
  onRetry,
}) {
  const [mode, setMode] = useState('bars');
  const canUseRadar = summary.teams.length >= 3;
  const effectiveMode = mode === 'radar' && canUseRadar ? 'radar' : 'bars';

  const chartData = summary.teams.map((t) => ({
    ...t,
    shortLabel: t.name.length > 18 ? `${t.name.slice(0, 16)}…` : t.name,
    progressLabel: t.expected > 0 ? `${t.percent}% (${t.given}/${t.expected})` : '0/0',
  }));

  const barHeight = Math.max(190, Math.min(460, chartData.length * 46 + 56));
  const badgeTone = toneForCompletion(summary.overallPercent, summary.totalExpected > 0);

  return (
    <section className="card card-enter" aria-labelledby="class-completion-title" style={{ marginBottom: '1.25rem' }}>
      <div className="row between" style={{ marginBottom: '0.65rem' }}>
        <div>
          <h2 id="class-completion-title" style={{ margin: 0 }}>
            Group evaluation completion
          </h2>
          <p className="muted small" style={{ margin: '0.2rem 0 0' }}>
            {effectiveMode === 'bars'
              ? `Completion progress for each capstone group in ${term}. Click any bar to inspect that team.`
              : `Radar comparison of peer evaluation completion percentages across capstone groups in ${term}.`}
          </p>
        </div>

        <div className="row">
          <Badge tone={badgeTone}>
            {badgeTone === 'done' ? (
              <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span className="tabular-nums">
              Class: {summary.overallPercent}% ({summary.totalGiven}/{summary.totalExpected})
            </span>
          </Badge>

          <div className="segmented no-print" role="group" aria-label="Completion chart style">
            <button
              type="button"
              aria-pressed={effectiveMode === 'bars'}
              onClick={() => setMode('bars')}
            >
              Progress bars
            </button>
            <button
              type="button"
              aria-pressed={effectiveMode === 'radar'}
              disabled={!canUseRadar}
              title={canUseRadar ? 'Compare groups on a radar chart' : 'Radar view requires at least 3 capstone groups'}
              onClick={() => setMode('radar')}
            >
              Radar view
            </button>
          </div>
        </div>
      </div>

      <div className="metric-strip" style={{ marginBottom: '1rem' }}>
        <span>
          Groups finished:{' '}
          <strong className="tabular-nums">
            {summary.completedTeamsCount}/{summary.eligibleTeamsCount}
          </strong>
        </span>
        <span>
          Submitted:{' '}
          <strong className="tabular-nums">
            {summary.totalGiven}/{summary.totalExpected}
          </strong>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--success)', display: 'inline-block' }}
          />
          Complete (100%)
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--accent)', display: 'inline-block' }}
          />
          In progress (50–99%)
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--warn)', display: 'inline-block' }}
          />
          Needs follow-up (&lt; 50%)
        </span>
      </div>

      {error && <ErrorNotice message={error} onRetry={onRetry} />}

      {loading ? (
        <Spinner label="Loading group completion rates…" />
      ) : chartData.length === 0 ? (
        <EmptyState icon={<Users size={22} strokeWidth={1.75} />}>
          No capstone groups match the current filter.
        </EmptyState>
      ) : effectiveMode === 'bars' ? (
        <div
          role="img"
          aria-label={`Horizontal progress bar chart showing evaluation completion rates for ${chartData.length} capstone groups in ${term}`}
          style={{ width: '100%', height: barHeight, minWidth: 0 }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 8, right: 92, left: 4, bottom: 8 }}
            >
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fill: 'var(--muted)', fontSize: 12 }}
                axisLine={{ stroke: 'var(--border)' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="shortLabel"
                width={120}
                tick={{ fill: 'var(--text)', fontSize: 12, fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CompletionTooltip />} cursor={{ fill: 'var(--surface-2)', opacity: 0.55 }} />
              <ReferenceLine x={100} stroke="var(--success)" strokeDasharray="4 4" strokeOpacity={0.55} />
              <Bar
                dataKey="plotPercent"
                name="Completion rate"
                barSize={22}
                radius={[6, 6, 6, 6]}
                background={{ fill: 'var(--surface-2)', radius: 6 }}
                cursor={onSelectTeam ? 'pointer' : 'default'}
                onClick={(entry) => {
                  const datum = entry?.payload ?? entry;
                  if (datum?.code && onSelectTeam) onSelectTeam(datum.code);
                }}
              >
                {chartData.map((entry) => {
                  const isActive = entry.code === activeTeamCode;
                  return (
                    <Cell
                      key={entry.code}
                      fill={colorForCompletion(entry)}
                      stroke={isActive ? 'var(--text)' : 'transparent'}
                      strokeWidth={isActive ? 1.75 : 0}
                    />
                  );
                })}
                <LabelList
                  dataKey="progressLabel"
                  position="right"
                  style={{
                    fill: 'var(--text)',
                    fontSize: 11.5,
                    fontWeight: 600,
                    fontFamily: 'var(--font-mono)',
                  }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div
          role="img"
          aria-label={`Radar chart comparing evaluation completion rates across ${chartData.length} capstone groups in ${term}`}
          style={{ width: '100%', height: 'clamp(260px, 40vw, 340px)', minWidth: 0 }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="72%" data={chartData}>
              <PolarGrid stroke="var(--border)" />
              <PolarAngleAxis
                dataKey="shortLabel"
                tick={{ fill: 'var(--text)', fontSize: 12, fontWeight: 600 }}
              />
              <PolarRadiusAxis
                angle={90}
                domain={[0, 100]}
                tickCount={5}
                tickFormatter={(v) => `${v}%`}
                tick={{ fill: 'var(--muted)', fontSize: 10 }}
              />
              <Tooltip content={<CompletionTooltip />} />
              <Radar
                name="Completion rate"
                dataKey="plotPercent"
                stroke="var(--accent)"
                strokeWidth={2.5}
                fill="var(--accent)"
                fillOpacity={0.28}
                dot={{ r: 4, fill: 'var(--accent)', stroke: 'var(--surface)', strokeWidth: 1.5 }}
                activeDot={{ r: 6 }}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
