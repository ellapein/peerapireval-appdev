import { check, supabase, watch } from '../lib/supabase';
import { deadlineFieldForTerm, formatDeadlineLabel } from '../lib/deadline';
import { MAX_NAME, MAX_PROJECT } from '../lib/peer';
import { recordAuditLogSafe } from './auditLogService';

const toDate = (v) => (v ? new Date(v) : null);

const toIso = (value) => {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

const toTeam = (r) => ({
  code: String(r.code),
  name: String(r.name ?? ''),
  project: String(r.project ?? ''),
  adviserId: String(r.adviser_id ?? ''),
  createdAt: toDate(r.created_at),
  midtermDeadline: toDate(r.midterm_deadline),
  finalDeadline: toDate(r.final_deadline),
});

/** The app uses names like midtermDeadline; the table columns are midterm_deadline. */
const deadlineColumn = (term) =>
  deadlineFieldForTerm(term) === 'finalDeadline' ? 'final_deadline' : 'midterm_deadline';

async function actorId(actor) {
  if (actor?.uid) return actor.uid;
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? '';
}

/** READ one team by its code. */
export async function getTeam(code) {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  const { data } = check(await supabase.from('teams').select('*').eq('code', normalized).maybeSingle());
  return data ? toTeam(data) : null;
}

/** LIVE one team. */
export function subscribeTeam(code, onData, onError) {
  return watch(['teams'], () => getTeam(code), onData, onError);
}

/** READ the teams owned by an adviser. */
export async function listAdviserTeams(adviserId, _options?) {
  const { data } = check(await supabase.from('teams').select('*').eq('adviser_id', adviserId));
  return (data ?? []).map(toTeam).sort((a, b) => a.name.localeCompare(b.name));
}

/** LIVE teams owned by an adviser. */
export function subscribeAdviserTeams(adviserId, onData, onError) {
  return watch(['teams'], () => listAdviserTeams(adviserId), onData, onError);
}

/** CREATE a team. The code is the primary key, so it is unique by design. */
export async function createTeam(adviserId, v, actorName) {
  const code = v.code.trim().toUpperCase();
  if (await getTeam(code)) throw new Error('That team code is already used.');
  const cleanName = v.name.trim().slice(0, MAX_NAME);
  check(
    await supabase.from('teams').insert({
      code,
      name: cleanName,
      project: v.project.trim().slice(0, MAX_PROJECT),
      adviser_id: adviserId,
      midterm_deadline: toIso(v.midtermDeadline),
      final_deadline: toIso(v.finalDeadline),
    }),
  );
  await recordAuditLogSafe({
    action: 'team_created',
    category: 'team',
    actorId: adviserId,
    actorName: actorName || 'Adviser',
    actorRole: 'adviser',
    adviserId,
    teamId: code,
    term: null,
    targetId: code,
    targetLabel: cleanName,
    details: `Created capstone team ${cleanName} (${code}).`,
  });
}

/** UPDATE a team's name, project and optional deadlines (the code never changes). */
export async function updateTeam(code, v, actor: Record<string, any> = {}) {
  const normalized = code.trim().toUpperCase();
  const cleanName = v.name.trim().slice(0, MAX_NAME);
  const payload: Record<string, any> = {
    name: cleanName,
    project: v.project.trim().slice(0, MAX_PROJECT),
  };
  if ('midtermDeadline' in v) payload.midterm_deadline = toIso(v.midtermDeadline);
  if ('finalDeadline' in v) payload.final_deadline = toIso(v.finalDeadline);
  check(await supabase.from('teams').update(payload).eq('code', normalized));
  const uid = await actorId(actor);
  await recordAuditLogSafe({
    action: 'team_updated',
    category: 'team',
    actorId: uid,
    actorName: actor.name || 'Adviser',
    actorRole: 'adviser',
    adviserId: uid || undefined,
    teamId: normalized,
    term: null,
    targetId: normalized,
    targetLabel: cleanName,
    details: `Updated team ${cleanName} (${normalized}) details.`,
  });
}

/** UPDATE or CLEAR the deadline of one period on one team. */
export async function updateTeamDeadline(code, term, deadlineDate, actor: Record<string, any> = {}) {
  const normalized = code.trim().toUpperCase();
  const iso = toIso(deadlineDate);
  check(await supabase.from('teams').update({ [deadlineColumn(term)]: iso }).eq('code', normalized));
  const label = iso ? formatDeadlineLabel(deadlineDate) : 'cleared';
  const uid = await actorId(actor);
  const teamLabel = actor.teamName || normalized;
  await recordAuditLogSafe({
    action: 'team_updated',
    category: 'team',
    actorId: uid,
    actorName: actor.name || 'Adviser',
    actorRole: 'adviser',
    adviserId: uid || undefined,
    teamId: normalized,
    term,
    targetId: normalized,
    targetLabel: teamLabel,
    details: iso ? `Set ${term} deadline for ${teamLabel} to ${label}.` : `Cleared ${term} deadline for ${teamLabel}.`,
  });
}

/** UPDATE or CLEAR one period's deadline on many teams at once. */
export async function updateAllTeamsDeadline(teams, term, deadlineDate, actor: Record<string, any> = {}) {
  const list = teams.filter((t) => t?.code);
  if (!list.length) return;
  const iso = toIso(deadlineDate);
  check(
    await supabase
      .from('teams')
      .update({ [deadlineColumn(term)]: iso })
      .in('code', list.map((t) => t.code)),
  );
  const label = iso ? formatDeadlineLabel(deadlineDate) : 'cleared';
  const uid = await actorId(actor);
  await Promise.all(
    list.map((t) =>
      recordAuditLogSafe({
        action: 'team_updated',
        category: 'team',
        actorId: uid,
        actorName: actor.name || 'Adviser',
        actorRole: 'adviser',
        adviserId: uid || undefined,
        teamId: t.code,
        term,
        targetId: t.code,
        targetLabel: t.name || t.code,
        details: iso
          ? `Set ${term} deadline for ${t.name || t.code} to ${label}.`
          : `Cleared ${term} deadline for ${t.name || t.code}.`,
      }),
    ),
  );
}

/**
 * DELETE a team. The database does the rest: its evaluations and grade settings are deleted
 * (ON DELETE CASCADE) and its students are un-assigned (ON DELETE SET NULL).
 * The audit entry is written first, because after the team is gone nobody owns it any more.
 */
export async function deleteTeamCascade(code, actor: Record<string, any> = {}) {
  const normalized = code.trim().toUpperCase();
  const team = await getTeam(normalized);
  const uid = await actorId(actor);
  const teamName = team?.name ?? actor.teamName ?? normalized;
  const { count } = check(
    await supabase.from('evaluations').select('*', { count: 'exact', head: true }).eq('team_id', normalized),
  );
  await recordAuditLogSafe({
    action: 'team_deleted',
    category: 'team',
    actorId: uid,
    actorName: actor.name || 'Adviser',
    actorRole: 'adviser',
    adviserId: team?.adviserId || uid,
    teamId: normalized,
    term: null,
    targetId: normalized,
    targetLabel: teamName,
    details: `Deleted team ${teamName} (${normalized}) and ${count ?? 0} evaluation(s).`,
  });
  check(await supabase.from('teams').delete().eq('code', normalized));
}

/** Remove a student from a team and delete every evaluation they gave or received (database function remove_member). */
export async function removeMember(teamCode, uid, actor: Record<string, any> = {}) {
  const normalized = teamCode.trim().toUpperCase();
  const { data: member } = check(await supabase.from('profiles').select('name').eq('id', uid).maybeSingle());
  const memberName = String(member?.name ?? actor.memberName ?? 'Student');
  const { count } = check(
    await supabase
      .from('evaluations')
      .select('*', { count: 'exact', head: true })
      .eq('team_id', normalized)
      .or(`evaluator_id.eq.${uid},evaluatee_id.eq.${uid}`),
  );
  check(await supabase.rpc('remove_member', { p_user: uid }));
  const adviser = await actorId(actor);
  await recordAuditLogSafe({
    action: 'member_removed',
    category: 'member',
    actorId: adviser,
    actorName: actor.name || 'Adviser',
    actorRole: 'adviser',
    adviserId: adviser || undefined,
    teamId: normalized,
    term: null,
    targetId: uid,
    targetLabel: memberName,
    details: `Removed ${memberName} from ${normalized} (${count ?? 0} evaluation(s) cleared).`,
  });
}
