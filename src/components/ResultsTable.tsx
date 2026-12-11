import { AlertTriangle } from 'lucide-react';
import { CRITERIA } from '../lib/peer';
import {
  isBelowAttentionThreshold,
  LOW_SCORE_THRESHOLD,
  studentAverageFromReceived,
} from '../lib/stats';
import Avatar from './Avatar';
import Badge, { toneForScore } from './Badge';

const Score = ({ n }) =>
  n == null ? (
    <span className="muted tabular-nums">—</span>
  ) : (
    <Badge tone={toneForScore(n)}>
      <span className="mono">{n.toFixed(1)}</span>
    </Badge>
  );

export default function ResultsTable({
  rows,
  teamName,
  threshold = LOW_SCORE_THRESHOLD,
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Student</th>
            <th>Team</th>
            {CRITERIA.map((c) => (
              <th className="num" key={c.id}>
                {c.label}
              </th>
            ))}
            <th className="num">Avg Peer Score</th>
            <th className="num">Received</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const avgScore = studentAverageFromReceived(r.received);
            const needsAttention = isBelowAttentionThreshold(avgScore, threshold);

            return (
              <tr key={r.member.uid} className={needsAttention ? 'row-attention' : undefined}>
                <td>
                  <div className="row" style={{ flexWrap: 'nowrap' }}>
                    <Avatar name={r.member.name} photoUrl={r.member.photoUrl} size="sm" />
                    <div>
                      <div className="row" style={{ gap: '0.35rem', flexWrap: 'nowrap' }}>
                        <strong>{r.member.name}</strong>
                        {needsAttention && (
                          <span
                            className="score-alert-icon"
                            title={`Average peer score (${avgScore.toFixed(1)}) is below ${threshold.toFixed(1)}`}
                            aria-label={`Needs attention: average peer score below ${threshold.toFixed(1)}`}
                          >
                            <AlertTriangle size={14} strokeWidth={2} aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <span className="muted small">{r.member.projectRole}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <span className="small">{teamName ?? r.member.teamId ?? '—'}</span>
                </td>
                {CRITERIA.map((c) => (
                  <td className="num" key={c.id}>
                    <Score n={r.perCriterion[c.id]} />
                  </td>
                ))}
                <td className="num">
                  <div className="row" style={{ justifyContent: 'flex-end', gap: '0.35rem', flexWrap: 'nowrap' }}>
                    {needsAttention && (
                      <span
                        className="score-alert-icon"
                        title={`Below ${threshold.toFixed(1)} threshold`}
                        aria-hidden="true"
                      >
                        <AlertTriangle size={14} strokeWidth={2} />
                      </span>
                    )}
                    <Score n={avgScore} />
                  </div>
                </td>
                <td className="num mono">{r.received.length}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
