import { describe, expect, it } from 'vitest';
import {
  buildClassGradeOverview,
  buildTeamGradebook,
  computeStudentIntegratedGrade,
  gradebookToCsv,
  gradeConfigKey,
  peerScoreToPercent,
  transmuteToPhGrade,
  validateGradeConfigForm,
} from '../grading';

const student = (uid, name, studentId = '2023-0001') => ({
  uid,
  name,
  email: `${uid}@sorsu.edu.ph`,
  role: 'student',
  studentId,
  teamId: 'CAP-ALPHA',
  projectRole: 'Member',
});

const evalOf = (from, to, score, teamId = 'CAP-ALPHA', term = 'Midterm') => ({
  id: `${from}_${to}_${term}`,
  teamId,
  term,
  evaluatorId: from,
  evaluateeId: to,
  ratings: {
    contribution: score,
    quality: score,
    communication: score,
    teamwork: score,
    reliability: score,
    initiative: score,
  },
  strengths: 'Consistently finishes assigned modules on schedule.',
  improvements: 'Share status updates earlier during sprints.',
  createdAt: null,
  updatedAt: null,
});

describe('grading engine', () => {
  it('converts 1-5 peer averages to percentage and Philippine grade equivalents', () => {
    expect(peerScoreToPercent(4.5)).toBe(90);
    expect(peerScoreToPercent(null)).toBeNull();
    expect(transmuteToPhGrade(97.5)).toEqual({ grade: '1.00', numeric: 1.0, remark: 'Excellent' });
    expect(transmuteToPhGrade(89.6)).toEqual({ grade: '1.75', numeric: 1.75, remark: 'Good' });
    expect(transmuteToPhGrade(75.0)).toEqual({ grade: '3.00', numeric: 3.0, remark: 'Passed' });
    expect(transmuteToPhGrade(72.4)).toEqual({ grade: '5.00', numeric: 5.0, remark: 'Needs Review' });
  });

  it('computes weighted integrated grades and marks pending when peer scores are missing', () => {
    const rated = computeStudentIntegratedGrade({
      peerAvg: 4.5,
      teamPeerAvg: 4.0,
      teamGrade: 90,
      peerWeight: 20,
      passingGrade: 75,
    });
    // 90 * 0.8 + 90 * 0.2 = 90.0
    expect(rated.peerPercent).toBe(90);
    expect(rated.contributionIndex).toBe(1.13);
    expect(rated.integratedPercent).toBe(90);
    expect(rated.phGrade.grade).toBe('1.75');
    expect(rated.status).toBe('passed');

    const below = computeStudentIntegratedGrade({
      peerAvg: 1.5,
      teamPeerAvg: 3.5,
      teamGrade: 78,
      peerWeight: 30,
      passingGrade: 75,
    });
    // 78 * 0.7 + 30 * 0.3 = 54.6 + 9.0 = 63.6
    expect(below.integratedPercent).toBe(63.6);
    expect(below.phGrade.grade).toBe('5.00');
    expect(below.status).toBe('at-risk');

    const pending = computeStudentIntegratedGrade({
      peerAvg: null,
      teamPeerAvg: null,
      teamGrade: 88,
      peerWeight: 20,
    });
    expect(pending.integratedPercent).toBeNull();
    expect(pending.status).toBe('pending');
  });

  it('builds a full team gradebook and cross-team overview', () => {
    const members = [
      student('u1', 'Ana Reyes', '2023-0101'),
      student('u2', 'Ben Cruz', '2023-0102'),
      student('u3', 'Cy Lim', '2023-0103'),
    ];
    const evals = [evalOf('u2', 'u1', 5), evalOf('u3', 'u1', 5), evalOf('u1', 'u2', 3)];
    const config = { teamGrade: 88, peerWeight: 25, passingGrade: 75, notes: 'Midterm defense' };

    const gb = buildTeamGradebook({ members, evaluations: evals, config });
    expect(gb.isSaved).toBe(true);
    expect(gb.stats.memberCount).toBe(3);
    expect(gb.stats.ratedCount).toBe(2);
    expect(gb.stats.pendingCount).toBe(1);
    expect(gb.stats.passedCount).toBe(2);

    const ana = gb.rows.find((r) => r.member.uid === 'u1');
    // 88 * 0.75 + 100 * 0.25 = 66 + 25 = 91
    expect(ana.integratedPercent).toBe(91);
    expect(ana.phGrade.grade).toBe('1.50');

    const overview = buildClassGradeOverview({
      teams: [{ code: 'CAP-ALPHA', name: 'Team Alpha', project: 'Health Portal' }],
      membersByTeam: { 'CAP-ALPHA': members },
      evaluationsByTeam: { 'CAP-ALPHA': evals },
      configsByKey: { [gradeConfigKey('CAP-ALPHA', 'Midterm')]: config },
      term: 'Midterm',
    });
    expect(overview).toHaveLength(1);
    expect(overview[0].isSaved).toBe(true);
    expect(overview[0].stats.averageIntegrated).toBe(86);
  });

  it('validates grade config inputs and exports formula-safe CSV', () => {
    expect(validateGradeConfigForm({ teamGrade: 88, peerWeight: 20, passingGrade: 75, notes: '' })).toEqual({});
    expect(validateGradeConfigForm({ teamGrade: 0, peerWeight: 0, passingGrade: 0, notes: '' })).toEqual({});
    expect(validateGradeConfigForm({ teamGrade: 100, peerWeight: 100, passingGrade: 100, notes: '' })).toEqual({});
    const bad = validateGradeConfigForm({ teamGrade: 110, peerWeight: 12.5, passingGrade: -5, notes: '' });
    expect(bad.teamGrade).toBeTruthy();
    expect(bad.peerWeight).toBeTruthy();
    expect(bad.passingGrade).toBeTruthy();
    expect(validateGradeConfigForm({ teamGrade: 80, peerWeight: 20, passingGrade: 105, notes: '' }).passingGrade).toBeTruthy();

    const gb = buildTeamGradebook({
      members: [student('u1', '=CMD()', '2023-0101')],
      evaluations: [evalOf('u2', 'u1', 4)],
      config: { teamGrade: 85, peerWeight: 20, passingGrade: 75 },
    });
    const csv = gradebookToCsv({
      team: { name: 'Team Alpha', code: 'CAP-ALPHA' },
      term: 'Midterm',
      gradebook: gb,
    });
    expect(csv).toContain(`"'=CMD()"`);
    expect(csv).toContain('"84.0"');
  });
});
