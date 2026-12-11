import {
  average,
  isBelowAttentionThreshold,
  LOW_SCORE_THRESHOLD,
  round1,
  studentAverageFromReceived,
  summarizeResults,
  teamSummary,
} from './stats';

export const DEFAULT_GRADE_CONFIG: Readonly<{
  teamGrade: number;
  peerWeight: number;
  passingGrade: number;
  notes: string;
}> = Object.freeze({
  teamGrade: 88,
  peerWeight: 20,
  passingGrade: 75,
  notes: '',
});

export function gradeConfigKey(teamId, term) {
  return `${String(teamId ?? '').trim().toUpperCase()}_${term === 'Final' ? 'Final' : 'Midterm'}`;
}

export function peerScoreToPercent(peerAvg) {
  if (peerAvg === null || peerAvg === undefined || Number.isNaN(Number(peerAvg))) return null;
  return round1((Number(peerAvg) / 5) * 100);
}

/**
 * Maps a 0-100 percentage score to the standard Philippine university 1.00-5.00 grading scale.
 */
export function transmuteToPhGrade(percent) {
  if (percent === null || percent === undefined || Number.isNaN(Number(percent))) return null;
  const p = Number(percent);
  if (p >= 97) return { grade: '1.00', numeric: 1.0, remark: 'Excellent' };
  if (p >= 94) return { grade: '1.25', numeric: 1.25, remark: 'Superior' };
  if (p >= 91) return { grade: '1.50', numeric: 1.5, remark: 'Very Good' };
  if (p >= 88) return { grade: '1.75', numeric: 1.75, remark: 'Good' };
  if (p >= 85) return { grade: '2.00', numeric: 2.0, remark: 'Above Average' };
  if (p >= 82) return { grade: '2.25', numeric: 2.25, remark: 'Satisfactory' };
  if (p >= 79) return { grade: '2.50', numeric: 2.5, remark: 'Fair' };
  if (p >= 76) return { grade: '2.75', numeric: 2.75, remark: 'Passing' };
  if (p >= 75) return { grade: '3.00', numeric: 3.0, remark: 'Passed' };
  return { grade: '5.00', numeric: 5.0, remark: 'Needs Review' };
}

export function computeStudentIntegratedGrade({
  peerAvg,
  teamPeerAvg = null,
  teamGrade = DEFAULT_GRADE_CONFIG.teamGrade,
  peerWeight = DEFAULT_GRADE_CONFIG.peerWeight,
  passingGrade = DEFAULT_GRADE_CONFIG.passingGrade,
}) {
  const peerPercent = peerScoreToPercent(peerAvg);
  const contributionIndex =
    peerAvg !== null && teamPeerAvg !== null && teamPeerAvg > 0
      ? Math.round((peerAvg / teamPeerAvg) * 100) / 100
      : null;

  if (peerPercent === null) {
    return {
      peerAvg: null,
      peerPercent: null,
      contributionIndex: null,
      integratedPercent: null,
      phGrade: null,
      status: 'pending',
    };
  }

  const cleanWeight = Math.min(100, Math.max(0, Math.round(Number(peerWeight))));
  const cleanBase = Math.min(100, Math.max(0, Number(teamGrade)));
  const cleanPassing = Math.min(100, Math.max(0, Number(passingGrade)));

  const integratedPercent = round1((cleanBase * (100 - cleanWeight) + peerPercent * cleanWeight) / 100);
  const phGrade = transmuteToPhGrade(integratedPercent);
  const status = integratedPercent >= cleanPassing ? 'passed' : 'at-risk';

  return {
    peerAvg,
    peerPercent,
    contributionIndex,
    integratedPercent,
    phGrade,
    status,
  };
}

export function validateGradeConfigForm(values) {
  const errors: Record<string, any> = {};
  const teamGrade = Number(values.teamGrade);
  const peerWeight = Number(values.peerWeight);
  const passingGrade = Number(values.passingGrade);
  const notes = String(values.notes ?? '').trim();

  if (values.teamGrade === '' || Number.isNaN(teamGrade) || teamGrade < 0 || teamGrade > 100) {
    errors.teamGrade = 'Enter a team base grade between 0 and 100.';
  }
  if (
    values.peerWeight === '' ||
    Number.isNaN(peerWeight) ||
    !Number.isInteger(peerWeight) ||
    peerWeight < 0 ||
    peerWeight > 100
  ) {
    errors.peerWeight = 'Peer evaluation weight must be a whole number from 0% to 100%.';
  }
  if (values.passingGrade === '' || Number.isNaN(passingGrade) || passingGrade < 0 || passingGrade > 100) {
    errors.passingGrade = 'Passing grade must be between 0 and 100.';
  }
  if (notes.length > 300) {
    errors.notes = 'Notes must be 300 characters or fewer.';
  }
  return errors;
}

export function buildTeamGradebook({
  members = [],
  evaluations = [],
  config = null,
  threshold = LOW_SCORE_THRESHOLD,
}) {
  const activeConfig = {
    teamGrade: config?.teamGrade ?? DEFAULT_GRADE_CONFIG.teamGrade,
    peerWeight: config?.peerWeight ?? DEFAULT_GRADE_CONFIG.peerWeight,
    passingGrade: config?.passingGrade ?? DEFAULT_GRADE_CONFIG.passingGrade,
    notes: config?.notes ?? '',
  };

  const resultRows = summarizeResults(members, evaluations);
  const summary = teamSummary(evaluations);
  const teamPeerAvg = summary.overall;

  const rows = resultRows.map((r) => {
    const peerAvg = studentAverageFromReceived(r.received);
    const computed = computeStudentIntegratedGrade({
      peerAvg,
      teamPeerAvg,
      teamGrade: activeConfig.teamGrade,
      peerWeight: activeConfig.peerWeight,
      passingGrade: activeConfig.passingGrade,
    });
    return {
      member: r.member,
      receivedCount: r.received.length,
      expectedCount: r.expected,
      teamGrade: activeConfig.teamGrade,
      peerWeight: activeConfig.peerWeight,
      passingGrade: activeConfig.passingGrade,
      needsAttention: isBelowAttentionThreshold(peerAvg, threshold),
      ...computed,
    };
  });

  const ratedScores = rows.map((r) => r.integratedPercent).filter((v) => v !== null);
  const averageIntegrated = ratedScores.length ? round1(average(ratedScores)) : null;

  return {
    config: activeConfig,
    isSaved: Boolean(config),
    rows,
    stats: {
      memberCount: rows.length,
      ratedCount: ratedScores.length,
      passedCount: rows.filter((r) => r.status === 'passed').length,
      atRiskCount: rows.filter((r) => r.status === 'at-risk').length,
      pendingCount: rows.filter((r) => r.status === 'pending').length,
      averageIntegrated,
      averageEquivalent: transmuteToPhGrade(averageIntegrated),
      teamPeerAvg,
    },
  };
}

export function buildClassGradeOverview({
  teams = [],
  membersByTeam = {},
  evaluationsByTeam = {},
  configsByKey = {},
  term = 'Midterm',
}) {
  return teams.map((team) => {
    const key = gradeConfigKey(team.code, term);
    const config = configsByKey[key] ?? null;
    const gradebook = buildTeamGradebook({
      members: membersByTeam[team.code] ?? [],
      evaluations: evaluationsByTeam[team.code] ?? [],
      config,
    });
    return {
      team,
      config: gradebook.config,
      isSaved: gradebook.isSaved,
      stats: gradebook.stats,
    };
  });
}

export function gradebookToCsv({ team, term, gradebook }) {
  const esc = (v) => {
    const raw = String(v ?? '');
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const header = [
    'Team',
    'Team Code',
    'Term',
    'Student ID',
    'Student Name',
    'Project Role',
    'Team Base Grade (%)',
    'Peer Weight (%)',
    'Peer Avg (1-5)',
    'Peer Score (%)',
    'Contribution Index',
    'Integrated Grade (%)',
    'PH Equivalent',
    'Remark',
    'Status',
  ];

  const lines = [header.map(esc).join(',')];

  for (const row of gradebook.rows) {
    lines.push(
      [
        team?.name ?? '',
        team?.code ?? '',
        term,
        row.member.studentId ?? '',
        row.member.name,
        row.member.projectRole,
        row.teamGrade.toFixed(1),
        row.peerWeight,
        row.peerAvg !== null ? row.peerAvg.toFixed(1) : '',
        row.peerPercent !== null ? row.peerPercent.toFixed(1) : '',
        row.contributionIndex !== null ? row.contributionIndex.toFixed(2) : '',
        row.integratedPercent !== null ? row.integratedPercent.toFixed(1) : '',
        row.phGrade ? row.phGrade.grade : '',
        row.phGrade ? row.phGrade.remark : '',
        row.status === 'passed' ? 'Passed' : row.status === 'at-risk' ? 'Below Passing' : 'Pending Peer Score',
      ]
        .map(esc)
        .join(','),
    );
  }

  return lines.join('\n');
}
