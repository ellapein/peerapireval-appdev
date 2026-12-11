import { describe, expect, it } from 'vitest';
import {
  classCompletionRates,
  classTeamRatings,
  completion,
  isBelowAttentionThreshold,
  overallOf,
  ratingBandDistribution,
  studentAverageFromReceived,
  summarizeResults,
  teamRatingsTrendOverPeriods,
  teamSeriesKey,
  teamSummary,
  toCsv,
} from '../stats';

const user = (uid, name) => ({
  uid,
  name,
  email: `${uid}@x.com`,
  role: 'student',
  studentId: null,
  teamId: 'T1',
  projectRole: 'Member',
});

const ev = (from, to, n, teamId = 'T1', term = 'Midterm') => ({
  id: `${from}_${to}_${term}`,
  teamId,
  term,
  evaluatorId: from,
  evaluateeId: to,
  ratings: { contribution: n, quality: n, communication: n, teamwork: n, reliability: n, initiative: n },
  strengths: 'good "work"',
  improvements: 'keep going',
  createdAt: null,
  updatedAt: null,
});

const members = [user('a', 'Ana'), user('b', 'Ben'), user('c', 'Cy')];

describe('stats', () => {
  it('computes the overall average of one evaluation', () => {
    expect(overallOf({ contribution: 5, quality: 4, communication: 5, teamwork: 5, reliability: 4, initiative: 5 })).toBe(4.7);
  });

  it('averages the exact (unrounded) means, not rounded scores', () => {
    const a = { contribution: 5, quality: 4, communication: 5, teamwork: 5, reliability: 4, initiative: 5 };
    const b = { contribution: 4, quality: 4, communication: 4, teamwork: 5, reliability: 4, initiative: 4 };
    const e1 = { ...ev('b', 'a', 1), ratings: a };
    const e2 = { ...ev('c', 'a', 1), ratings: b };
    expect(summarizeResults(members, [e1, e2]).find((r) => r.member.uid === 'a').overall).toBe(4.4);
  });

  it('averages ratings received per student and counts given evaluations', () => {
    const rows = summarizeResults(members, [ev('b', 'a', 5), ev('c', 'a', 3), ev('a', 'b', 4)]);
    const ana = rows.find((r) => r.member.uid === 'a');
    expect(ana.overall).toBe(4);
    expect(ana.received).toHaveLength(2);
    expect(ana.given).toBe(1);
    expect(ana.expected).toBe(2);
    expect(rows.find((r) => r.member.uid === 'c').overall).toBeNull();
  });

  it('computes dynamic average from received evaluations and flags scores below threshold', () => {
    expect(studentAverageFromReceived([])).toBeNull();
    expect(studentAverageFromReceived([ev('b', 'a', 2), ev('c', 'a', 1)])).toBe(1.5);
    expect(isBelowAttentionThreshold(1.5)).toBe(true);
    expect(isBelowAttentionThreshold(2.0)).toBe(false);
    expect(isBelowAttentionThreshold(null)).toBe(false);
  });

  it('reports completion percentage', () => {
    const rows = summarizeResults(members, [ev('b', 'a', 5), ev('c', 'a', 3), ev('a', 'b', 4)]);
    expect(completion(rows)).toEqual({ given: 3, expected: 6, percent: 50 });
    expect(completion([])).toEqual({ given: 0, expected: 0, percent: 0 });
  });

  it('computes team-wide criterion summary', () => {
    const summary = teamSummary([ev('b', 'a', 5), ev('c', 'a', 3)]);
    expect(summary.totalEvaluations).toBe(2);
    expect(summary.overall).toBe(4);
    expect(summary.perCriterion.contribution).toBe(4);
    expect(teamSummary([]).overall).toBeNull();
  });

  it('aggregates class-wide team averages and handles unrated teams', () => {
    const teams = [
      { code: 'CAP-BRAVO', name: 'Team Bravo', project: 'Inventory App', adviserId: 'adv1' },
      { code: 'CAP-ALPHA', name: 'Team Alpha', project: 'Health Portal', adviserId: 'adv1' },
      { code: 'CAP-CHARLIE', name: 'Team Charlie', project: 'Queue System', adviserId: 'adv1' },
    ];
    const perf = classTeamRatings(teams, {
      'CAP-ALPHA': [ev('a', 'b', 5, 'CAP-ALPHA'), ev('b', 'a', 4, 'CAP-ALPHA')],
      'CAP-BRAVO': [ev('c', 'd', 3, 'CAP-BRAVO')],
      'CAP-CHARLIE': [],
    });

    expect(perf.ratedTeamsCount).toBe(2);
    expect(perf.totalEvaluations).toBe(3);
    expect(perf.classAverage).toBe(4);
    expect(perf.teams.map((t) => t.code)).toEqual(['CAP-ALPHA', 'CAP-BRAVO', 'CAP-CHARLIE']);
    expect(perf.teams[0].averageRating).toBe(4.5);
    expect(perf.teams[1].averageRating).toBe(3);
    expect(perf.teams[2].averageRating).toBeNull();
  });

  it('buckets rated teams into 1–5 rating distribution bands', () => {
    const teams = [
      { code: 'T1', name: 'Team 1', project: 'P1', adviserId: 'adv1' },
      { code: 'T2', name: 'Team 2', project: 'P2', adviserId: 'adv1' },
      { code: 'T3', name: 'Team 3', project: 'P3', adviserId: 'adv1' },
      { code: 'T4', name: 'Team 4', project: 'P4', adviserId: 'adv1' },
    ];
    const perf = classTeamRatings(teams, {
      T1: [ev('a', 'b', 5, 'T1')],
      T2: [ev('a', 'b', 4, 'T2')],
      T3: [ev('a', 'b', 2, 'T3')],
      T4: [],
    });
    const bands = ratingBandDistribution(perf.teams);
    expect(bands.find((b) => b.id === 'outstanding').teamCount).toBe(1);
    expect(bands.find((b) => b.id === 'strong').teamCount).toBe(1);
    expect(bands.find((b) => b.id === 'needs-support').teamCount).toBe(1);
    expect(bands.find((b) => b.id === 'satisfactory').teamCount).toBe(0);
    expect(bands.find((b) => b.id === 'at-risk').teamCount).toBe(0);
  });

  it('computes temporal team and class trends across Midterm and Final periods', () => {
    const teams = [
      { code: 'CAP-BRAVO', name: 'Team Bravo', project: 'Inventory App', adviserId: 'adv1' },
      { code: 'CAP-ALPHA', name: 'Team Alpha', project: 'Health Portal', adviserId: 'adv1' },
    ];
    const trend = teamRatingsTrendOverPeriods(teams, {
      'CAP-ALPHA': [
        ev('a', 'b', 3, 'CAP-ALPHA', 'Midterm'),
        ev('a', 'b', 5, 'CAP-ALPHA', 'Final'),
      ],
      'CAP-BRAVO': [
        ev('c', 'd', 4, 'CAP-BRAVO', 'Midterm'),
        ev('c', 'd', 4, 'CAP-BRAVO', 'Final'),
      ],
    });

    expect(trend.hasAnyEvaluations).toBe(true);
    expect(trend.ratedPeriodsCount).toBe(2);
    expect(trend.points[0].period).toBe('Midterm');
    expect(trend.points[0].classAverage).toBe(3.5);
    expect(trend.points[0][teamSeriesKey('CAP-ALPHA')]).toBe(3);
    expect(trend.points[1].period).toBe('Final');
    expect(trend.points[1].classAverage).toBe(4.5);
    expect(trend.points[1][teamSeriesKey('CAP-ALPHA')]).toBe(5);
    expect(trend.classDelta).toBe(1);

    const alphaTrend = trend.teams.find((t) => t.code === 'CAP-ALPHA');
    expect(alphaTrend.delta).toBe(2);
    expect(alphaTrend.latestAverage).toBe(5);
  });

  it('handles partial evaluation periods cleanly in temporal trends', () => {
    const teams = [{ code: 'CAP-ALPHA', name: 'Team Alpha', project: 'Health Portal', adviserId: 'adv1' }];
    const trend = teamRatingsTrendOverPeriods(teams, {
      'CAP-ALPHA': [ev('a', 'b', 4, 'CAP-ALPHA', 'Midterm')],
    });
    expect(trend.ratedPeriodsCount).toBe(1);
    expect(trend.points[0].classAverage).toBe(4);
    expect(trend.points[1].classAverage).toBeNull();
    expect(trend.classDelta).toBeNull();
    expect(trend.teams[0].delta).toBeNull();
  });

  it('aggregates completion rates across capstone groups and handles small teams', () => {
    const teams = [
      { code: 'CAP-BRAVO', name: 'Team Bravo', project: 'Inventory App', adviserId: 'adv1' },
      { code: 'CAP-ALPHA', name: 'Team Alpha', project: 'Health Portal', adviserId: 'adv1' },
      { code: 'CAP-SOLO', name: 'Team Solo', project: 'Queue App', adviserId: 'adv1' },
    ];
    const membersByTeam = {
      'CAP-ALPHA': [user('a', 'Ana'), user('b', 'Ben')],
      'CAP-BRAVO': [user('c', 'Cy'), user('d', 'Dan'), user('e', 'Eli')],
      'CAP-SOLO': [user('f', 'Fay')],
    };
    const evalsByTeam = {
      'CAP-ALPHA': [ev('a', 'b', 5, 'CAP-ALPHA'), ev('b', 'a', 4, 'CAP-ALPHA')],
      'CAP-BRAVO': [ev('c', 'd', 4, 'CAP-BRAVO'), ev('d', 'e', 5, 'CAP-BRAVO'), ev('e', 'c', 4, 'CAP-BRAVO')],
      'CAP-SOLO': [],
    };

    const result = classCompletionRates(teams, membersByTeam, evalsByTeam);
    expect(result.eligibleTeamsCount).toBe(2);
    expect(result.completedTeamsCount).toBe(1);
    expect(result.totalGiven).toBe(5);
    expect(result.totalExpected).toBe(8);
    expect(result.overallPercent).toBe(63);
    expect(result.teams.map((t) => t.code)).toEqual(['CAP-ALPHA', 'CAP-BRAVO', 'CAP-SOLO']);
    expect(result.teams[0].percent).toBe(100);
    expect(result.teams[1].percent).toBe(50);
    expect(result.teams[2].expected).toBe(0);
    expect(result.teams[2].percent).toBe(0);
  });

  it('exports CSV with escaped quotes', () => {
    const rows = summarizeResults(members, [ev('b', 'a', 5)]);
    const csv = toCsv('Midterm', rows, (id) => members.find((m) => m.uid === id).name);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"Ben"');
    expect(lines[1]).toContain('"good ""work"""');
  });
});

