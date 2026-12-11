import { check, supabase, watch } from '../lib/supabase';
import { DEFAULT_GRADE_CONFIG, gradeConfigKey } from '../lib/grading';
import { recordAuditLogSafe } from './auditLogService';

const toGradeConfig = (r) => ({
  id: gradeConfigKey(String(r.team_id), r.term === 'Final' ? 'Final' : 'Midterm'),
  teamId: String(r.team_id ?? ''),
  term: r.term === 'Final' ? 'Final' : 'Midterm',
  adviserId: String(r.adviser_id ?? ''),
  teamGrade: r.team_grade != null ? Number(r.team_grade) : DEFAULT_GRADE_CONFIG.teamGrade,
  peerWeight: r.peer_weight != null ? Number(r.peer_weight) : DEFAULT_GRADE_CONFIG.peerWeight,
  passingGrade: r.passing_grade != null ? Number(r.passing_grade) : DEFAULT_GRADE_CONFIG.passingGrade,
  notes: r.notes ? String(r.notes) : '',
  createdAt: r.created_at ? new Date(r.created_at) : null,
  updatedAt: r.updated_at ? new Date(r.updated_at) : null,
});

const indexByKey = (rows) => {
  const map: Record<string, any> = {};
  for (const r of rows ?? []) {
    const cfg = toGradeConfig(r);
    map[gradeConfigKey(cfg.teamId, cfg.term)] = cfg;
  }
  return map;
};

/** READ every grade integration config owned by the adviser, keyed by team + term. */
export async function listAdviserGradeConfigs(adviserId, _options?) {
  const { data } = check(await supabase.from('grade_configs').select('*').eq('adviser_id', adviserId));
  return indexByKey(data);
}

/** LIVE version of listAdviserGradeConfigs. */
export function subscribeAdviserGradeConfigs(adviserId, onData, onError) {
  return watch(['grade_configs'], () => listAdviserGradeConfigs(adviserId), onData, onError);
}

/** CREATE or UPDATE a team's grade integration config for one period (upsert on team + term). */
export async function saveGradeConfig({
  teamId,
  term,
  adviserId,
  teamGrade,
  peerWeight,
  passingGrade,
  notes = '',
  teamName = '',
  actorName = '',
}) {
  const normalizedTeam = String(teamId ?? '').trim().toUpperCase();
  const normalizedTerm = term === 'Final' ? 'Final' : 'Midterm';
  const cleanTeamGrade = Math.round(Math.min(100, Math.max(0, Number(teamGrade))) * 10) / 10;
  const cleanPeerWeight = Math.round(Math.min(100, Math.max(0, Number(peerWeight))));
  const cleanPassing = Math.round(Math.min(100, Math.max(0, Number(passingGrade))) * 10) / 10;
  const cleanNotes = String(notes ?? '').trim().slice(0, 300) || null;
  const { data: sessionData } = await supabase.auth.getSession();
  const uid = adviserId || sessionData.session?.user?.id || '';

  check(
    await supabase.from('grade_configs').upsert(
      {
        team_id: normalizedTeam,
        term: normalizedTerm,
        adviser_id: uid,
        team_grade: cleanTeamGrade,
        peer_weight: cleanPeerWeight,
        passing_grade: cleanPassing,
        notes: cleanNotes,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'team_id,term' },
    ),
  );

  await recordAuditLogSafe({
    action: 'grade_config_saved',
    category: 'grade',
    actorId: uid,
    actorName: actorName || 'Adviser',
    actorRole: 'adviser',
    adviserId: uid,
    teamId: normalizedTeam,
    term: normalizedTerm,
    targetId: gradeConfigKey(normalizedTeam, normalizedTerm),
    targetLabel: teamName || normalizedTeam,
    details: `Saved ${normalizedTerm} grade integration for ${teamName || normalizedTeam} (Base ${cleanTeamGrade.toFixed(1)}%, Peer weight ${cleanPeerWeight}%).`,
  });
}
