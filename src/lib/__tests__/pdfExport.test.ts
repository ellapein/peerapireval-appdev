import { describe, expect, it } from 'vitest';
import { buildSummaryTableData } from '../pdfExport';
import { summarizeResults, teamSummary } from '../stats';

const student = (uid, name, studentId, projectRole = 'Developer') => ({
  uid,
  name,
  email: `${uid}@student.sorsu.edu.ph`,
  role: 'student',
  studentId,
  teamId: 'CAP-ALPHA',
  projectRole,
});

const evalDoc = (evaluatorId, evaluateeId, score) => ({
  id: `CAP-ALPHA_Midterm_${evaluatorId}_${evaluateeId}`,
  teamId: 'CAP-ALPHA',
  term: 'Midterm',
  evaluatorId,
  evaluateeId,
  ratings: {
    contribution: score,
    quality: score,
    communication: score,
    teamwork: score,
    reliability: score,
    initiative: score,
  },
  strengths: 'Delivered sprint tasks consistently.',
  improvements: 'Share status updates earlier.',
  createdAt: null,
  updatedAt: null,
});

describe('buildSummaryTableData', () => {
  it('formats student rows, criterion averages, overall scores, and the team average footer', () => {
    const members = [
      student('u1', 'Juan Dela Cruz', '2023-0105', 'Team Leader'),
      student('u2', 'Maria Santos', '2023-0106', 'Frontend'),
      student('u3', 'Carlo Reyes', '2023-0107', 'Backend'),
    ];
    const evals = [evalDoc('u2', 'u1', 5), evalDoc('u3', 'u1', 4), evalDoc('u1', 'u2', 4)];

    const rows = summarizeResults(members, evals);
    const summary = teamSummary(evals);
    const { head, body, foot } = buildSummaryTableData(rows, summary);

    expect(head[0]).toEqual([
      'Student',
      'Project Role',
      'Contribution',
      'Quality of work',
      'Communication',
      'Teamwork',
      'Reliability',
      'Initiative',
      'Overall',
      'Received',
    ]);

    expect(body).toHaveLength(3);
    expect(body[0]).toEqual([
      'Juan Dela Cruz\n(2023-0105)',
      'Team Leader',
      '4.5',
      '4.5',
      '4.5',
      '4.5',
      '4.5',
      '4.5',
      '4.5',
      '2',
    ]);
    expect(body[2]).toEqual([
      'Carlo Reyes\n(2023-0107)',
      'Backend',
      '—',
      '—',
      '—',
      '—',
      '—',
      '—',
      '—',
      '0',
    ]);

    expect(foot[0]).toEqual([
      'Team Average',
      '3 members',
      '4.3',
      '4.3',
      '4.3',
      '4.3',
      '4.3',
      '4.3',
      '4.3',
      '3',
    ]);
  });
});
