import { check, supabase, watch } from '../lib/supabase';

const toAuditLog = (r) => ({
  id: String(r.id),
  action: String(r.action ?? ''),
  category: String(r.category ?? 'account'),
  actorId: String(r.actor_id ?? ''),
  actorName: String(r.actor_name ?? 'User'),
  actorRole: r.actor_role === 'adviser' ? 'adviser' : 'student',
  adviserId: String(r.adviser_id ?? ''),
  teamId: r.team_id ? String(r.team_id) : null,
  term: r.term === 'Midterm' || r.term === 'Final' ? r.term : null,
  targetId: r.target_id ? String(r.target_id) : null,
  targetLabel: r.target_label ? String(r.target_label) : null,
  details: String(r.details ?? ''),
  createdAt: r.created_at ? new Date(r.created_at) : null,
});

const clampStr = (value, max) => {
  const s = String(value ?? '').trim();
  return s ? s.slice(0, max) : null;
};

/** Adds one row to audit_logs. The database only allows INSERT on this table (no edit, no delete). */
export async function recordAuditLog(input) {
  const { data: sessionData } = await supabase.auth.getSession();
  const currentUid = sessionData.session?.user?.id ?? '';
  const actorId = input.actorId || currentUid;
  if (!actorId) return null;

  const teamId = input.teamId ? String(input.teamId).trim().toUpperCase().slice(0, 20) : null;
  let adviserId = input.adviserId ? String(input.adviserId).trim() : '';

  if (!adviserId && teamId) {
    const { data } = await supabase.from('teams').select('adviser_id').eq('code', teamId).maybeSingle();
    adviserId = String(data?.adviser_id ?? '');
  }
  if (!adviserId) return null;

  const details = clampStr(input.details, 300) || 'Recorded system change.';
  const row = {
    actor_id: actorId,
    actor_name: clampStr(input.actorName, 100) || 'PeerApirEval User',
    actor_role: input.actorRole === 'adviser' ? 'adviser' : 'student',
    adviser_id: adviserId,
    team_id: teamId,
    term: input.term === 'Midterm' || input.term === 'Final' ? input.term : null,
    action: input.action,
    category: input.category ?? 'account',
    target_id: clampStr(input.targetId, 254),
    target_label: clampStr(input.targetLabel, 200),
    details: details.length < 3 ? `${details} log`.slice(0, 300) : details,
  };
  check(await supabase.from('audit_logs').insert(row));
  return 'ok';
}

/** Best-effort wrapper so audit recording never blocks or breaks a primary user action. */
export async function recordAuditLogSafe(input) {
  try {
    return await recordAuditLog(input);
  } catch (err) {
    console.warn('Audit log write skipped:', (err as any)?.message ?? err);
    return null;
  }
}

/** READ (adviser only) – newest first. */
export async function listAuditLogsForAdviser(adviserId, _options?) {
  const { data } = check(
    await supabase
      .from('audit_logs')
      .select('*')
      .eq('adviser_id', adviserId)
      .order('created_at', { ascending: false })
      .limit(1000),
  );
  return (data ?? []).map(toAuditLog);
}

/** LIVE list of the adviser's audit logs. */
export function subscribeAuditLogsForAdviser(adviserId, onData, onError) {
  return watch(['audit_logs'], () => listAuditLogsForAdviser(adviserId), onData, onError);
}
