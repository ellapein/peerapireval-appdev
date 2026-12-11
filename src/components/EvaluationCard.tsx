import type { ReactNode } from 'react';
import { Award } from 'lucide-react';
import { CRITERIA } from '../lib/peer';
import { overallOf } from '../lib/stats';
import Avatar from './Avatar';
import Badge from './Badge';

export default function EvaluationCard({
  evaluation: e,
  title,
  subtitle,
  showAvatar = true,
  avatarPhotoUrl,
  actions,
}: {
  evaluation: any;
  title: string;
  subtitle?: string;
  showAvatar?: boolean;
  avatarPhotoUrl?: string | null;
  actions?: ReactNode;
}) {
  return (
    <article className="card interactive eval-card">
      <div className="row between">
        <div className="row" style={{ minWidth: 0 }}>
          {showAvatar && <Avatar name={title} photoUrl={avatarPhotoUrl} size="sm" />}
          <div style={{ minWidth: 0 }}>
            <h3 style={{ margin: 0 }}>{title}</h3>
            {subtitle && <span className="muted small">{subtitle}</span>}
          </div>
        </div>
        <Badge tone="info" title="Overall average">
          <Award size={13} strokeWidth={1.75} aria-hidden="true" />
          <span className="tabular-nums">{overallOf(e.ratings).toFixed(1)}</span>
        </Badge>
      </div>

      <div className="metric-strip" aria-label="Ratings breakdown">
        {CRITERIA.map((c) => (
          <span key={c.id}>
            {c.label}: <strong>{e.ratings[c.id]}</strong>
          </span>
        ))}
      </div>

      <div className="feedback-block">
        <strong>Did well</strong>
        <span>{e.strengths}</span>
      </div>
      <div className="feedback-block">
        <strong>Could improve</strong>
        <span>{e.improvements}</span>
      </div>

      {actions && <div className="row">{actions}</div>}
    </article>
  );
}
