export const AUDIT_ACTION_META = {
  evaluation_submitted: { label: 'Evaluation submitted', category: 'evaluation', tone: 'done' },
  evaluation_updated: { label: 'Evaluation updated', category: 'evaluation', tone: 'info' },
  evaluation_deleted: { label: 'Evaluation removed', category: 'evaluation', tone: 'danger' },
  team_created: { label: 'Team created', category: 'team', tone: 'done' },
  team_updated: { label: 'Team updated', category: 'team', tone: 'info' },
  team_deleted: { label: 'Team deleted', category: 'team', tone: 'danger' },
  member_joined: { label: 'Member joined', category: 'member', tone: 'done' },
  member_removed: { label: 'Member removed', category: 'member', tone: 'todo' },
  profile_updated: { label: 'Profile updated', category: 'account', tone: 'info' },
  adviser_invite_added: { label: 'Adviser approved', category: 'account', tone: 'done' },
  adviser_invite_removed: { label: 'Invite revoked', category: 'account', tone: 'todo' },
  grade_config_saved: { label: 'Grade settings saved', category: 'grade', tone: 'done' },
};

export const AUDIT_CATEGORIES = [
  { id: 'all', label: 'All events' },
  { id: 'evaluation', label: 'Evaluations' },
  { id: 'grade', label: 'Grades' },
  { id: 'team', label: 'Teams' },
  { id: 'member', label: 'Members' },
  { id: 'account', label: 'Account & Access' },
];

export function metaForAuditAction(action) {
  return AUDIT_ACTION_META[action] ?? { label: String(action || 'System event'), category: 'account', tone: 'neutral' };
}

export function formatRelativeTime(date, now = new Date()) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const diffSec = Math.round((now.getTime() - date.getTime()) / 1000);
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString();
}

function resolveMemberName(membersByTeam, teamId, uid, fallback = 'Former member') {
  if (!uid) return fallback;
  const list = membersByTeam?.[teamId] ?? [];
  const found = list.find((m) => m.uid === uid);
  return found?.name || fallback;
}

/**
 * Combines immutable `auditLogs` documents with baseline historical records derived from
 * existing `evaluations` and `teams` (so records created before audit logging started still
 * appear chronologically without duplicating newer persisted audit logs).
 */
export function mergeAndSortAuditEntries({
  logs = [],
  evaluations = [],
  teams = [],
  membersByTeam = {},
  adviserName = 'Capstone Adviser',
}) {
  const persistedKeys = new Set();
  const entries = logs.map((log) => {
    if (log.targetId) {
      persistedKeys.add(`${log.action}:${log.targetId}`);
    }
    return {
      ...log,
      source: 'audit',
    };
  });

  for (const ev of evaluations) {
    const evaluatorName = resolveMemberName(membersByTeam, ev.teamId, ev.evaluatorId, 'Team member');
    const evaluateeName = resolveMemberName(membersByTeam, ev.teamId, ev.evaluateeId, 'Teammate');

    if (ev.createdAt && !persistedKeys.has(`evaluation_submitted:${ev.id}`)) {
      entries.push({
        id: `baseline_submit_${ev.id}`,
        action: 'evaluation_submitted',
        category: 'evaluation',
        actorId: ev.evaluatorId,
        actorName: evaluatorName,
        actorRole: 'student',
        adviserId: '',
        teamId: ev.teamId,
        term: ev.term,
        targetId: ev.id,
        targetLabel: evaluateeName,
        details: `Submitted ${ev.term} peer evaluation for ${evaluateeName}.`,
        createdAt: ev.createdAt,
        source: 'baseline',
      });
    }

    if (
      ev.updatedAt &&
      ev.createdAt &&
      ev.updatedAt.getTime() - ev.createdAt.getTime() > 2000 &&
      !persistedKeys.has(`evaluation_updated:${ev.id}`)
    ) {
      entries.push({
        id: `baseline_update_${ev.id}`,
        action: 'evaluation_updated',
        category: 'evaluation',
        actorId: ev.evaluatorId,
        actorName: evaluatorName,
        actorRole: 'student',
        adviserId: '',
        teamId: ev.teamId,
        term: ev.term,
        targetId: ev.id,
        targetLabel: evaluateeName,
        details: `Updated ${ev.term} peer evaluation for ${evaluateeName}.`,
        createdAt: ev.updatedAt,
        source: 'baseline',
      });
    }
  }

  for (const team of teams) {
    if (team.createdAt && !persistedKeys.has(`team_created:${team.code}`)) {
      entries.push({
        id: `baseline_team_${team.code}`,
        action: 'team_created',
        category: 'team',
        actorId: team.adviserId,
        actorName: adviserName,
        actorRole: 'adviser',
        adviserId: team.adviserId,
        teamId: team.code,
        term: null,
        targetId: team.code,
        targetLabel: team.name,
        details: `Created capstone team ${team.name} (${team.code}).`,
        createdAt: team.createdAt,
        source: 'baseline',
      });
    }
  }

  entries.sort((a, b) => {
    const ta = a.createdAt instanceof Date ? a.createdAt.getTime() : 0;
    const tb = b.createdAt instanceof Date ? b.createdAt.getTime() : 0;
    if (tb !== ta) return tb - ta;
    return String(a.id).localeCompare(String(b.id));
  });

  return entries;
}

export function filterAuditEntries(entries, { query = '', category = 'all', teamId = 'all', term = 'all' } = {}) {
  const q = query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (category && category !== 'all' && entry.category !== category) return false;
    if (teamId && teamId !== 'all' && entry.teamId !== teamId) return false;
    if (term && term !== 'all' && entry.term !== term) return false;
    if (!q) return true;
    const meta = metaForAuditAction(entry.action);
    return (
      entry.actorName.toLowerCase().includes(q) ||
      (entry.targetLabel ?? '').toLowerCase().includes(q) ||
      (entry.teamId ?? '').toLowerCase().includes(q) ||
      entry.details.toLowerCase().includes(q) ||
      meta.label.toLowerCase().includes(q)
    );
  });
}

export function auditLogsToCsv(entries, teamNameOf = (code) => code || '') {
  const esc = (v) => {
    const raw = String(v ?? '');
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const header = ['Timestamp', 'Action', 'Category', 'Actor', 'Role', 'Team', 'Team Code', 'Period', 'Target', 'Details'];
  const lines = [header.map(esc).join(',')];

  for (const entry of entries) {
    const meta = metaForAuditAction(entry.action);
    const ts = entry.createdAt instanceof Date ? entry.createdAt.toISOString() : '';
    lines.push(
      [
        ts,
        meta.label,
        entry.category,
        entry.actorName,
        entry.actorRole,
        entry.teamId ? teamNameOf(entry.teamId) : '',
        entry.teamId ?? '',
        entry.term ?? '',
        entry.targetLabel ?? '',
        entry.details,
      ]
        .map(esc)
        .join(','),
    );
  }

  return lines.join('\n');
}
