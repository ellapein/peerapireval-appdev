import { describe, expect, it } from 'vitest';
import {
  auditLogsToCsv,
  filterAuditEntries,
  formatRelativeTime,
  mergeAndSortAuditEntries,
  metaForAuditAction,
} from '../auditLog';

describe('auditLog helpers', () => {
  const t1 = new Date('2026-12-03T01:00:00.000Z');
  const t2 = new Date('2026-12-03T02:00:00.000Z');
  const t3 = new Date('2026-12-03T03:00:00.000Z');

  it('merges persisted audit logs with baseline evaluations and teams without duplicates', () => {
    const logs = [
      {
        id: 'log_1',
        action: 'evaluation_submitted',
        category: 'evaluation',
        actorId: 'stu_a',
        actorName: 'Ana Reyes',
        actorRole: 'student',
        adviserId: 'adv_1',
        teamId: 'CAP-ALPHA',
        term: 'Midterm',
        targetId: 'stu_a_stu_b_Midterm',
        targetLabel: 'Ben Cruz',
        details: 'Submitted Midterm peer evaluation for Ben Cruz.',
        createdAt: t2,
      },
    ];

    const evaluations = [
      // Already represented by log_1 above -> should NOT duplicate
      {
        id: 'stu_a_stu_b_Midterm',
        teamId: 'CAP-ALPHA',
        term: 'Midterm',
        evaluatorId: 'stu_a',
        evaluateeId: 'stu_b',
        createdAt: t2,
        updatedAt: t2,
      },
      // Legacy evaluation without an auditLogs doc -> should appear in chronological order with update
      {
        id: 'stu_b_stu_a_Final',
        teamId: 'CAP-ALPHA',
        term: 'Final',
        evaluatorId: 'stu_b',
        evaluateeId: 'stu_a',
        createdAt: t1,
        updatedAt: t3,
      },
    ];

    const teams = [
      {
        code: 'CAP-ALPHA',
        name: 'Team Alpha',
        project: 'Portal',
        adviserId: 'adv_1',
        createdAt: new Date('2026-12-01T00:00:00.000Z'),
      },
    ];

    const membersByTeam = {
      'CAP-ALPHA': [
        { uid: 'stu_a', name: 'Ana Reyes' },
        { uid: 'stu_b', name: 'Ben Cruz' },
      ],
    };

    const merged = mergeAndSortAuditEntries({
      logs,
      evaluations,
      teams,
      membersByTeam,
      adviserName: 'Prof. Goyal',
    });

    expect(merged.map((e) => e.action)).toEqual([
      'evaluation_updated',
      'evaluation_submitted',
      'evaluation_submitted',
      'team_created',
    ]);
    expect(merged[0].actorName).toBe('Ben Cruz');
    expect(merged[0].targetLabel).toBe('Ana Reyes');
    expect(merged[3].actorName).toBe('Prof. Goyal');
  });

  it('filters entries by category, team, term, and search query', () => {
    const entries = [
      {
        id: '1',
        action: 'evaluation_submitted',
        category: 'evaluation',
        actorName: 'Ana Reyes',
        targetLabel: 'Ben Cruz',
        teamId: 'CAP-ALPHA',
        term: 'Midterm',
        details: 'Submitted Midterm peer evaluation for Ben Cruz.',
        createdAt: t2,
      },
      {
        id: '2',
        action: 'team_created',
        category: 'team',
        actorName: 'Prof. Goyal',
        targetLabel: 'Team Bravo',
        teamId: 'CAP-BRAVO',
        term: null,
        details: 'Created capstone team Team Bravo (CAP-BRAVO).',
        createdAt: t1,
      },
    ];

    expect(filterAuditEntries(entries, { category: 'evaluation' })).toHaveLength(1);
    expect(filterAuditEntries(entries, { teamId: 'CAP-BRAVO' })).toHaveLength(1);
    expect(filterAuditEntries(entries, { term: 'Midterm' })).toHaveLength(1);
    expect(filterAuditEntries(entries, { query: 'ana' })).toHaveLength(1);
    expect(filterAuditEntries(entries, { query: 'nonexistent' })).toHaveLength(0);
  });

  it('escapes CSV formulas and exports clean lines', () => {
    const csv = auditLogsToCsv(
      [
        {
          id: '1',
          action: 'team_updated',
          category: 'team',
          actorName: '=SUM(A1)',
          actorRole: 'adviser',
          teamId: 'CAP-ALPHA',
          term: null,
          targetLabel: 'Team Alpha',
          details: 'Updated "Team Alpha"',
          createdAt: t1,
        },
      ],
      () => 'Team Alpha',
    );
    const lines = csv.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"\'=SUM(A1)"');
    expect(lines[1]).toContain('"Updated ""Team Alpha"""');
  });

  it('formats relative time and action metadata cleanly', () => {
    const now = new Date('2026-12-03T03:05:00.000Z');
    expect(formatRelativeTime(new Date('2026-12-03T03:04:40.000Z'), now)).toBe('Just now');
    expect(formatRelativeTime(new Date('2026-12-03T03:00:00.000Z'), now)).toBe('5m ago');
    expect(metaForAuditAction('evaluation_submitted').tone).toBe('done');
  });
});
