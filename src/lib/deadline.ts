const pad2 = (n) => String(Math.max(0, Math.floor(n))).padStart(2, '0');

export function deadlineFieldForTerm(term) {
  return term === 'Final' ? 'finalDeadline' : 'midtermDeadline';
}

export function getDeadlineForTerm(team, term) {
  if (!team) return null;
  const raw = team[deadlineFieldForTerm(term)];
  return raw instanceof Date && !Number.isNaN(raw.getTime()) ? raw : null;
}

export function formatDeadlineLabel(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return 'No deadline set';
  return date.toLocaleString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function toDateTimeLocalValue(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const yyyy = date.getFullYear();
  const mm = pad2(date.getMonth() + 1);
  const dd = pad2(date.getDate());
  const hh = pad2(date.getHours());
  const min = pad2(date.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

export function fromDateTimeLocalValue(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatOverdueDuration(absMs) {
  const totalMinutes = Math.max(1, Math.floor(absMs / 60_000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

/**
 * Computes live countdown segments and semantic urgency state for an evaluation deadline.
 */
export function computeCountdown(deadline, now = new Date(), { allCompleted = false } = {}) {
  if (!(deadline instanceof Date) || Number.isNaN(deadline.getTime())) return null;

  const diffMs = deadline.getTime() - now.getTime();
  const isExpired = diffMs <= 0;
  const clampedMs = Math.max(0, diffMs);

  const totalSeconds = Math.floor(clampedMs / 1000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  let urgency = 'ontrack';
  let tone = 'info';
  let badgeText = 'Open';

  if (allCompleted) {
    urgency = 'done';
    tone = 'done';
    badgeText = isExpired ? 'Submitted on time' : 'All submitted';
  } else if (isExpired) {
    urgency = 'expired';
    tone = 'danger';
    badgeText = 'Past due';
  } else if (diffMs <= 24 * 3600 * 1000) {
    urgency = 'critical';
    tone = 'danger';
    badgeText = 'Due < 24h';
  } else if (diffMs <= 72 * 3600 * 1000) {
    urgency = 'soon';
    tone = 'todo';
    badgeText = 'Due soon';
  } else {
    badgeText = `${days}d left`;
  }

  return {
    deadline,
    diffMs,
    isExpired,
    days,
    hours,
    minutes,
    seconds,
    urgency,
    tone,
    badgeText,
    overdueLabel: isExpired ? formatOverdueDuration(Math.abs(diffMs)) : '',
    formattedDeadline: formatDeadlineLabel(deadline),
  };
}
