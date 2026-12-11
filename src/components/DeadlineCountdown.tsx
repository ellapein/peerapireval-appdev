import { useEffect, useState } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, Clock } from 'lucide-react';
import { computeCountdown } from '../lib/deadline';
import Badge from './Badge';

const pad2 = (n) => String(n).padStart(2, '0');

export default function DeadlineCountdown({ deadline, term, remainingCount = 0, totalCount = 0 }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!deadline) return undefined;
    setNow(new Date());
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, [deadline]);

  const allCompleted = totalCount > 0 && remainingCount === 0;
  const info = computeCountdown(deadline, now, { allCompleted });

  if (!info) {
    return (
      <div className="metric-strip" style={{ marginTop: '0.85rem' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <CalendarClock size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>
            No <strong>{term}</strong> submission deadline has been set by your adviser yet.
          </span>
        </span>
      </div>
    );
  }

  const cells = [
    { value: info.days, unit: info.days === 1 ? 'Day' : 'Days' },
    { value: pad2(info.hours), unit: 'Hours' },
    { value: pad2(info.minutes), unit: 'Mins' },
    { value: pad2(info.seconds), unit: 'Secs' },
  ];

  let encouragement = `Plenty of time left — ${remainingCount} teammate evaluation${remainingCount === 1 ? '' : 's'} remaining.`;
  if (allCompleted) {
    encouragement = `All ${totalCount} teammate evaluation${totalCount === 1 ? '' : 's'} submitted. You can still update responses until the deadline.`;
  } else if (info.urgency === 'expired') {
    encouragement = `The ${term} deadline passed ${info.overdueLabel} ago. Please submit your remaining ${remainingCount} evaluation${remainingCount === 1 ? '' : 's'} right away.`;
  } else if (info.urgency === 'critical') {
    encouragement = `Less than 24 hours left — finish your remaining ${remainingCount} teammate evaluation${remainingCount === 1 ? '' : 's'} today.`;
  } else if (info.urgency === 'soon') {
    encouragement = `Deadline approaching — ${remainingCount} teammate evaluation${remainingCount === 1 ? '' : 's'} left to submit.`;
  }

  return (
    <section
      className={`card countdown-panel urgency-${info.urgency} card-enter`}
      aria-labelledby="deadline-countdown-title"
      style={{ marginBottom: '1.5rem' }}
    >
      <div className="row between" style={{ gap: '0.75rem' }}>
        <div style={{ minWidth: 0 }}>
          <h2 id="deadline-countdown-title" className="row" style={{ margin: 0, gap: '0.45rem' }}>
            <CalendarClock size={18} strokeWidth={1.75} className="muted" aria-hidden="true" />
            <span>{term} submission deadline</span>
          </h2>
          <p className="muted small mono" style={{ margin: '0.25rem 0 0' }}>
            Due {info.formattedDeadline}
          </p>
        </div>

        <Badge tone={info.tone}>
          {info.urgency === 'done' ? (
            <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" />
          ) : info.urgency === 'critical' || info.urgency === 'expired' ? (
            <AlertTriangle size={14} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
          )}
          <span className="tabular-nums">{info.badgeText}</span>
        </Badge>
      </div>

      <div
        className="countdown-grid"
        role="timer"
        aria-live="off"
        aria-label={`${info.days} days, ${info.hours} hours, ${info.minutes} minutes, ${info.seconds} seconds remaining until ${term} deadline`}
      >
        {cells.map((c) => (
          <div className="countdown-cell" key={c.unit}>
            <span className="countdown-num">{c.value}</span>
            <span className="countdown-unit">{c.unit}</span>
          </div>
        ))}
      </div>

      <p className="small" style={{ margin: 0, color: info.urgency === 'expired' || info.urgency === 'critical' ? 'var(--danger)' : 'var(--muted)', fontWeight: info.urgency === 'critical' || info.urgency === 'expired' ? 600 : 400 }}>
        {encouragement}
      </p>
    </section>
  );
}
