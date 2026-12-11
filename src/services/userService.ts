import { isValidAvatarUrl } from '../lib/avatarImage';
import { check, supabase, watch } from '../lib/supabase';
import { MAX_NAME } from '../lib/peer';
import { recordAuditLogSafe } from './auditLogService';

export const toProfile = (r) => ({
  uid: String(r.id),
  name: String(r.name ?? ''),
  email: String(r.email ?? ''),
  role: r.role === 'adviser' ? 'adviser' : 'student',
  studentId: r.student_id ?? null,
  teamId: r.team_id ?? null,
  projectRole: String(r.project_role ?? 'Member'),
  photoUrl: typeof r.photo_url === 'string' && isValidAvatarUrl(r.photo_url) ? r.photo_url : null,
  deadlineRemindersEnabled: r.deadline_reminders_enabled !== false,
});

/** READ one user profile (null when the account has no profile yet). */
export async function getProfile(uid) {
  const { data } = check(await supabase.from('profiles').select('*').eq('id', uid).maybeSingle());
  return data ? toProfile(data) : null;
}

/** LIVE profile of the signed-in user. */
export function subscribeProfile(uid, onData, onError) {
  return watch(['profiles'], () => getProfile(uid), onData, onError);
}

/** READ all students of a team (name-sorted). */
export async function listTeamStudents(teamId, _options?) {
  const { data } = check(
    await supabase.from('profiles').select('*').eq('team_id', teamId).eq('role', 'student'),
  );
  return (data ?? []).map(toProfile).sort((a, b) => a.name.localeCompare(b.name));
}

/** LIVE students of one team. */
export function subscribeTeamStudents(teamId, onData, onError) {
  return watch(['profiles'], () => listTeamStudents(teamId), onData, onError);
}

/** READ students of several teams at once, grouped by team code. */
export async function listTeamStudentsForTeams(teamCodes, _options?) {
  const codes = Array.from(new Set<string>(teamCodes.filter(Boolean)));
  if (codes.length === 0) return {};
  const { data } = check(
    await supabase.from('profiles').select('*').in('team_id', codes).eq('role', 'student'),
  );
  const byTeam: Record<string, any[]> = Object.fromEntries(codes.map((c) => [c, []]));
  for (const row of data ?? []) byTeam[row.team_id]?.push(toProfile(row));
  for (const c of codes) byTeam[c].sort((a, b) => a.name.localeCompare(b.name));
  return byTeam;
}

/** LIVE students of several teams. */
export function subscribeTeamStudentsForTeams(teamCodes, onData, onError) {
  const codes = Array.from(new Set<string>(teamCodes.filter(Boolean)));
  if (codes.length === 0) {
    onData({});
    return () => {};
  }
  return watch(['profiles'], () => listTeamStudentsForTeams(codes), onData, onError);
}

async function currentUser() {
  const { data } = await supabase.auth.getUser();
  return data.user;
}

/** UPDATE own name, project role and optional profile picture (the database allows only these columns). */
export async function updateProfile(uid, fields) {
  const trimmedName = fields.name.trim().slice(0, MAX_NAME);
  const payload: Record<string, any> = { name: trimmedName, project_role: fields.projectRole };
  if (fields.photoUrl !== undefined) {
    if (!isValidAvatarUrl(fields.photoUrl)) {
      throw new Error('Selected profile picture is invalid or too large.');
    }
    payload.photo_url = fields.photoUrl ?? null;
  }
  let teamId = fields.teamId ?? null;
  if (!teamId) teamId = (await getProfile(uid))?.teamId ?? null;

  check(await supabase.from('profiles').update(payload).eq('id', uid));

  if (teamId) {
    await recordAuditLogSafe({
      action: 'profile_updated',
      category: 'account',
      actorId: uid,
      actorName: trimmedName,
      actorRole: 'student',
      teamId,
      term: null,
      targetId: uid,
      targetLabel: trimmedName,
      details: `${trimmedName} updated their profile (${fields.projectRole}).`,
    });
  }
}

/** UPDATE own adviser display name and optional profile picture. */
export async function updateAdviserName(uid, name, photoUrl) {
  const trimmedName = name.trim().slice(0, MAX_NAME);
  const payload: Record<string, any> = { name: trimmedName };
  if (photoUrl !== undefined) {
    if (!isValidAvatarUrl(photoUrl)) {
      throw new Error('Selected profile picture is invalid or too large.');
    }
    payload.photo_url = photoUrl ?? null;
  }
  check(await supabase.from('profiles').update(payload).eq('id', uid));
  await recordAuditLogSafe({
    action: 'profile_updated',
    category: 'account',
    actorId: uid,
    actorName: trimmedName,
    actorRole: 'adviser',
    adviserId: uid,
    teamId: null,
    term: null,
    targetId: uid,
    targetLabel: trimmedName,
    details: `${trimmedName} updated their adviser profile.`,
  });
}

/** One helper for students and advisers to update name, role and photo. */
export async function updateAccountProfile(uid, role, fields) {
  if (role === 'adviser') {
    await updateAdviserName(uid, fields.name, fields.photoUrl);
    return;
  }
  await updateProfile(uid, {
    name: fields.name,
    projectRole: fields.projectRole ?? 'Member',
    photoUrl: fields.photoUrl,
    teamId: fields.teamId,
  });
}

/** UPDATE the email deadline reminder opt-in. */
export async function updateNotificationPreference(uid, enabled) {
  check(
    await supabase.from('profiles').update({ deadline_reminders_enabled: Boolean(enabled) }).eq('id', uid),
  );
}

/** Join a team by code (database function join_team: only a student with no team can do it). */
export async function joinTeam(_uid, teamCode, _actorName?: string) {
  check(await supabase.rpc('join_team', { p_code: teamCode.trim().toUpperCase() }));
}

const toInvite = (r) => ({
  email: String(r.email ?? ''),
  addedBy: String(r.added_by ?? ''),
  createdAt: r.created_at ? new Date(r.created_at) : null,
});

async function listInvites() {
  const { data } = check(await supabase.from('adviser_invites').select('*'));
  return (data ?? []).map(toInvite).sort((a, b) => a.email.localeCompare(b.email));
}

/** LIVE list of approved adviser emails (advisers only). */
export function subscribeAdviserInvites(onData, onError) {
  return watch(['adviser_invites'], listInvites, onData, onError);
}

/** CREATE an adviser invite. */
export async function addAdviserInvite(email, addedBy, actorName) {
  const normalized = email.trim().toLowerCase();
  check(await supabase.from('adviser_invites').insert({ email: normalized, added_by: addedBy }));
  await recordAuditLogSafe({
    action: 'adviser_invite_added',
    category: 'account',
    actorId: addedBy,
    actorName: actorName || 'Adviser',
    actorRole: 'adviser',
    adviserId: addedBy,
    teamId: null,
    term: null,
    targetId: normalized,
    targetLabel: normalized,
    details: `Approved ${normalized} for adviser registration.`,
  });
}

/** DELETE an adviser invite. */
export async function removeAdviserInvite(email, actor: Record<string, any> = {}) {
  const normalized = email.trim().toLowerCase();
  check(await supabase.from('adviser_invites').delete().eq('email', normalized));
  const actorId = actor.uid || (await currentUser())?.id || '';
  await recordAuditLogSafe({
    action: 'adviser_invite_removed',
    category: 'account',
    actorId,
    actorName: actor.name || 'Adviser',
    actorRole: 'adviser',
    adviserId: actorId,
    teamId: null,
    term: null,
    targetId: normalized,
    targetLabel: normalized,
    details: `Revoked adviser invite for ${normalized}.`,
  });
}
