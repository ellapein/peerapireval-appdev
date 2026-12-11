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
import EmptyState from './EmptyState';

function barColor(row) {
  if (row.integratedPercent === null) return 'var(--border)';
  if (row.status === 'at-risk') return 'var(--danger)';
  if (row.integratedPercent >= 88) return 'var(--success)';
  return 'var(--accent)';
}

function GradeTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length || !payload[0]?.payload) return null;
  const row = payload[0].payload;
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
        maxWidth: 270,
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: '0.15rem' }}>{row.fullName}</div>
      <div className="muted small" style={{ marginBottom: '0.45rem' }}>
        {row.role}
      </div>
      <div className="row between" style={{ gap: '1rem' }}>
        <span className="muted">Integrated grade</span>
        <strong className="mono">
          {row.integratedPercent !== null ? `${row.integratedPercent.toFixed(1)}%` : 'Pending'}
        </strong>
      </div>
      {row.phGrade && (
        <div className="row between" style={{ gap: '1rem', marginTop: '0.2rem' }}>
          <span className="muted">Equivalent</span>
          <strong className="mono">
            {row.phGrade.grade} ({row.phGrade.remark})
          </strong>
        </div>
      )}
      <div className="row between" style={{ gap: '1rem', marginTop: '0.2rem' }}>
        <span className="muted">Peer score</span>
        <strong className="mono">
          {row.peerAvg !== null ? `${row.peerAvg.toFixed(1)} / 5.0 (${row.peerPercent.toFixed(1)}%)` : 'No evals'}
        </strong>
      </div>
      <div className="row between" style={{ gap: '1rem', marginTop: '0.2rem' }}>
        <span className="muted">Team base</span>
        <strong className="mono">{row.teamGrade.toFixed(1)}%</strong>
      </div>
    </div>
  );
}

export default function GradeIntegrationChart({ gradebook, teamName, term }) {
  const data = gradebook.rows.map((r) => ({
    uid: r.member.uid,
    shortName: r.member.name.split(' ')[0],
    fullName: r.member.name,
    role: r.member.projectRole,
    integratedPercent: r.integratedPercent,
    plotScore: r.integratedPercent ?? 0,
    phGrade: r.phGrade,
    peerAvg: r.peerAvg,
    peerPercent: r.peerPercent,
    teamGrade: r.teamGrade,
    status: r.status,
  }));

  if (gradebook.stats.ratedCount === 0) {
    return (
      <section className="card card-enter" aria-labelledby="grade-chart-title" style={{ marginBottom: '1.25rem' }}>
        <h2 id="grade-chart-title" style={{ margin: '0 0 0.35rem' }}>
          Individual integrated score comparison
        </h2>
        <EmptyState icon={<BarChart3 size={22} strokeWidth={1.75} />}>
          No peer evaluations have been recorded for {teamName} in {term} yet. Integrated scores will appear as soon as
          teammates submit evaluations.
        </EmptyState>
      </section>
    );
  }

  return (
    <section className="card card-enter" aria-labelledby="grade-chart-title" style={{ marginBottom: '1.25rem' }}>
      <div className="row between" style={{ marginBottom: '0.65rem' }}>
        <div>
          <h2 id="grade-chart-title" style={{ margin: 0 }}>
            Individual integrated score comparison
          </h2>
          <p className="muted small" style={{ margin: '0.2rem 0 0' }}>
            Compares each student&apos;s peer-weighted grade against the team base grade ({gradebook.config.teamGrade.toFixed(1)}%)
            and passing threshold ({gradebook.config.passingGrade.toFixed(1)}%).
          </p>
        </div>
      </div>

      <div
        role="img"
        aria-label={`Bar chart comparing integrated capstone grades for members of ${teamName} in ${term}`}
        style={{ width: '100%', height: 'clamp(220px, 34vw, 280px)', minWidth: 0 }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 16, right: 16, left: -12, bottom: 8 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="shortName"
              tick={{ fill: 'var(--text)', fontSize: 12, fontWeight: 600 }}
              axisLine={{ stroke: 'var(--border)' }}
              tickLine={false}
              interval={0}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickFormatter={(v) => `${v}%`}
              tick={{ fill: 'var(--muted)', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<GradeTooltip />} cursor={{ fill: 'var(--surface-2)', opacity: 0.55 }} />
            <ReferenceLine
              y={gradebook.config.teamGrade}
              stroke="var(--primary)"
              strokeDasharray="4 4"
              label={{
                value: `Base ${gradebook.config.teamGrade.toFixed(1)}%`,
                position: 'insideTopRight',
                fill: 'var(--primary)',
                fontSize: 11,
                fontWeight: 600,
              }}
            />
            <ReferenceLine
              y={gradebook.config.passingGrade}
              stroke="var(--danger)"
              strokeDasharray="3 3"
              strokeOpacity={0.65}
              label={{
                value: `Pass ${gradebook.config.passingGrade.toFixed(0)}%`,
                position: 'insideBottomRight',
                fill: 'var(--danger)',
                fontSize: 11,
                fontWeight: 600,
              }}
            />
            <Bar dataKey="plotScore" name="Integrated grade" radius={[6, 6, 0, 0]} maxBarSize={54}>
              {data.map((entry) => (
                <Cell key={entry.uid} fill={barColor(entry)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
