import { check, supabase, watch } from '../lib/supabase';
import { evaluationId, MAX_COMMENT } from '../lib/peer';
import { recordAuditLogSafe } from './auditLogService';

const RATING_KEYS = ['contribution', 'quality', 'communication', 'teamwork', 'reliability', 'initiative'];

const toEvaluation = (r) => ({
  id: evaluationId(r.evaluator_id, r.evaluatee_id, r.term),
  teamId: String(r.team_id),
  term: r.term === 'Final' ? 'Final' : 'Midterm',
  evaluatorId: String(r.evaluator_id),
  evaluateeId: String(r.evaluatee_id),
  ratings: Object.fromEntries(RATING_KEYS.map((k) => [k, Number(r[k])])),
  strengths: String(r.strengths ?? ''),
  improvements: String(r.improvements ?? ''),
  createdAt: r.created_at ? new Date(r.created_at) : null,
  updatedAt: r.updated_at ? new Date(r.updated_at) : null,
});

const byNewest = (a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0);

/**
 * READ – evaluations the signed-in student WROTE.
 * PRIVACY: this is the only evaluation query a student runs. Even without the filter, the
 * Row Level Security policy would only ever return rows where evaluator_id is the signed-in user.
 */
export async function listWrittenBy(evaluatorId) {
  const { data } = check(await supabase.from('evaluations').select('*').eq('evaluator_id', evaluatorId));
  return (data ?? []).map(toEvaluation).sort(byNewest);
}

/** LIVE evaluations written by the signed-in student. */
export function subscribeWrittenBy(evaluatorId, onData, onError) {
  return watch(['evaluations'], () => listWrittenBy(evaluatorId), onData, onError);
}

export async function getWritten(evaluatorId, evaluateeId, term) {
  const { data } = check(
    await supabase
      .from('evaluations')
      .select('*')
      .eq('evaluator_id', evaluatorId)
      .eq('evaluatee_id', evaluateeId)
      .eq('term', term)
      .maybeSingle(),
  );
  return data ? toEvaluation(data) : null;
}

/** CREATE or UPDATE (one evaluation per evaluator + teammate + term; the primary key enforces it). */
export async function saveEvaluation(input) {
  const id = evaluationId(input.evaluatorId, input.evaluateeId, input.term);
  const strengths = input.strengths.trim().slice(0, MAX_COMMENT);
  const improvements = input.improvements.trim().slice(0, MAX_COMMENT);
  const ratingCols = Object.fromEntries(RATING_KEYS.map((k) => [k, input.ratings[k]]));

  let alreadyExists = typeof input.isEditing === 'boolean' ? input.isEditing : null;
  if (alreadyExists === null) {
    alreadyExists = Boolean(await getWritten(input.evaluatorId, input.evaluateeId, input.term));
  }
  const evaluateeLabel = input.evaluateeName || 'Teammate';
  const actorName = input.actorName || 'Student';

  if (alreadyExists) {
    check(
      await supabase
        .from('evaluations')
        .update({ ...ratingCols, strengths, improvements })
        .eq('evaluator_id', input.evaluatorId)
        .eq('evaluatee_id', input.evaluateeId)
        .eq('term', input.term),
    );
    await recordAuditLogSafe({
      action: 'evaluation_updated',
      category: 'evaluation',
      actorId: input.evaluatorId,
      actorName,
      actorRole: 'student',
      teamId: input.teamId,
      term: input.term,
      targetId: id,
      targetLabel: evaluateeLabel,
      details: `Updated ${input.term} peer evaluation for ${evaluateeLabel}.`,
    });
    return 'updated';
  }

  check(
    await supabase.from('evaluations').insert({
      evaluator_id: input.evaluatorId,
      evaluatee_id: input.evaluateeId,
      term: input.term,
      team_id: input.teamId,
      ...ratingCols,
      strengths,
      improvements,
    }),
  );
  await recordAuditLogSafe({
    action: 'evaluation_submitted',
    category: 'evaluation',
    actorId: input.evaluatorId,
    actorName,
    actorRole: 'student',
    teamId: input.teamId,
    term: input.term,
    targetId: id,
    targetLabel: evaluateeLabel,
    details: `Submitted ${input.term} peer evaluation for ${evaluateeLabel}.`,
  });
  return 'created';
}

/** DELETE an evaluation (by its author, or by the adviser who owns the team). */
export async function deleteEvaluation(id, context: Record<string, any> = {}) {
  const [evaluatorId, evaluateeId, term] = String(id).split('_');
  const { data: existing } = check(
    await supabase
      .from('evaluations')
      .select('team_id')
      .eq('evaluator_id', evaluatorId)
      .eq('evaluatee_id', evaluateeId)
      .eq('term', term)
      .maybeSingle(),
  );
  check(
    await supabase
      .from('evaluations')
      .delete()
      .eq('evaluator_id', evaluatorId)
      .eq('evaluatee_id', evaluateeId)
      .eq('term', term),
  );

  const teamId = context.teamId ?? existing?.team_id ?? null;
  const logTerm = context.term ?? term ?? null;
  const targetLabel = context.evaluateeName || 'Teammate';
  const { data: sessionData } = await supabase.auth.getSession();
  const actorId = context.actorId || sessionData.session?.user?.id || '';
  const actorRole = context.actorRole === 'adviser' ? 'adviser' : 'student';
  const actorName = context.actorName || (actorRole === 'adviser' ? 'Adviser' : 'Student');

  await recordAuditLogSafe({
    action: 'evaluation_deleted',
    category: 'evaluation',
    actorId,
    actorName,
    actorRole,
    adviserId: actorRole === 'adviser' ? actorId : undefined,
    teamId,
    term: logTerm,
    targetId: id,
    targetLabel,
    details:
      actorRole === 'adviser'
        ? `Removed ${logTerm ?? ''} evaluation by ${context.evaluatorName || 'student'} for ${targetLabel}.`.replace(/\s+/g, ' ')
        : `Deleted own ${logTerm ?? ''} evaluation for ${targetLabel}.`.replace(/\s+/g, ' '),
  });
}

/** READ (adviser) – every evaluation of a team in one term. */
export async function listForTeam(teamId, term, _options?) {
  const { data } = check(
    await supabase.from('evaluations').select('*').eq('team_id', teamId).eq('term', term),
  );
  return (data ?? []).map(toEvaluation);
}

/** READ (adviser) – evaluations of several teams in one term, grouped by team code. */
export async function listForTeams(teamCodes, term, _options?) {
  const codes = Array.from(new Set<string>(teamCodes.filter(Boolean)));
  if (codes.length === 0) return {};
  const { data } = check(
    await supabase.from('evaluations').select('*').in('team_id', codes).eq('term', term),
  );
  const byTeam: Record<string, any[]> = Object.fromEntries(codes.map((c) => [c, []]));
  for (const row of data ?? []) byTeam[row.team_id]?.push(toEvaluation(row));
  return byTeam;
}

/** LIVE evaluations of a team in one term (adviser). */
export function subscribeForTeam(teamId, term, onData, onError) {
  return watch(['evaluations'], () => listForTeam(teamId, term), onData, onError);
}

/** LIVE evaluations of several teams in one term (adviser). */
export function subscribeForTeams(teamCodes, term, onData, onError) {
  const codes = Array.from(new Set<string>(teamCodes.filter(Boolean)));
  if (codes.length === 0) {
    onData({});
    return () => {};
  }
  return watch(['evaluations'], () => listForTeams(codes, term), onData, onError);
}

/** READ (adviser) – every evaluation of a team across all periods. */
export async function listAllTermsForTeam(teamId, _options?) {
  const { data } = check(await supabase.from('evaluations').select('*').eq('team_id', teamId));
  return (data ?? []).map(toEvaluation);
}

/** READ (adviser) – all periods for several teams, grouped by team code. */
export async function listAllTermsForTeams(teamCodes, _options?) {
  const codes = Array.from(new Set<string>(teamCodes.filter(Boolean)));
  if (codes.length === 0) return {};
  const { data } = check(await supabase.from('evaluations').select('*').in('team_id', codes));
  const byTeam: Record<string, any[]> = Object.fromEntries(codes.map((c) => [c, []]));
  for (const row of data ?? []) byTeam[row.team_id]?.push(toEvaluation(row));
  return byTeam;
}

/** LIVE every evaluation of a team (adviser). */
export function subscribeAllTermsForTeam(teamId, onData, onError) {
  return watch(['evaluations'], () => listAllTermsForTeam(teamId), onData, onError);
}

/** LIVE every evaluation of several teams (adviser). */
export function subscribeAllTermsForTeams(teamCodes, onData, onError) {
  const codes = Array.from(new Set<string>(teamCodes.filter(Boolean)));
  if (codes.length === 0) {
    onData({});
    return () => {};
  }
  return watch(['evaluations'], () => listAllTermsForTeams(codes), onData, onError);
}
