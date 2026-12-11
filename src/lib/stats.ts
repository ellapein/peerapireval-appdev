import { CRITERIA, TERMS } from './peer';

export const round1 = (n) => Math.round(n * 10) / 10;
export const average = (nums) => (nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0);

/** Exact mean of the six ratings (use for aggregates). */
export const meanOf = (r) => average(CRITERIA.map((c) => r[c.id]));

/** Mean rounded to one decimal (use for display). */
export const overallOf = (r) => round1(meanOf(r));

export const LOW_SCORE_THRESHOLD = 2.0;

/** Dynamically computes a student's aggregate average peer score from their received evaluations. */
export function studentAverageFromReceived(received) {
  return received.length ? round1(average(received.map((e) => meanOf(e.ratings)))) : null;
}

/** Returns true when a rated student's aggregate peer score is below the attention threshold. */
export function isBelowAttentionThreshold(score, threshold = LOW_SCORE_THRESHOLD) {
  return score !== null && score < threshold;
}

/** Adviser-side aggregation: one row per student with averages of the ratings they received. */
export function summarizeResults(members, evaluations) {
  return members.map((member) => {
    const received = evaluations.filter((e) => e.evaluateeId === member.uid);
    const perCriterion: Record<string, any> = {};
    for (const c of CRITERIA) {
      perCriterion[c.id] = received.length ? round1(average(received.map((e) => e.ratings[c.id]))) : null;
    }
    return {
      member,
      received,
      perCriterion,
      overall: studentAverageFromReceived(received),
      given: evaluations.filter((e) => e.evaluatorId === member.uid).length,
      expected: Math.max(members.length - 1, 0),
    };
  });
}

export function completion(rows) {
  const expected = rows.reduce((s, r) => s + r.expected, 0);
  const given = rows.reduce((s, r) => s + r.given, 0);
  return { given, expected, percent: expected ? Math.round((given / expected) * 100) : 0 };
}

/** Computes team-wide criterion averages and overall team mean across all evaluations. */
export function teamSummary(evaluations) {
  const perCriterion: Record<string, any> = {};
  for (const c of CRITERIA) {
    perCriterion[c.id] = evaluations.length ? round1(average(evaluations.map((e) => e.ratings[c.id]))) : null;
  }
  const overall = evaluations.length ? round1(average(evaluations.map((e) => meanOf(e.ratings)))) : null;
  return { totalEvaluations: evaluations.length, perCriterion, overall };
}

/**
 * Aggregates average ratings across all of an adviser's teams for a term.
 * Rated teams are sorted highest-to-lowest average rating; unrated teams follow alphabetically.
 */
export function classTeamRatings(teams, evaluationsByTeam) {
  const allMeans = [];

  const summaries = teams.map((team) => {
    const evals = evaluationsByTeam[team.code] ?? [];
    const perCriterion: Record<string, any> = {};
    for (const c of CRITERIA) {
      perCriterion[c.id] = evals.length ? round1(average(evals.map((e) => e.ratings[c.id]))) : null;
    }
    const means = evals.map((e) => meanOf(e.ratings));
    for (const m of means) allMeans.push(m);
    const exactMean = means.length ? average(means) : null;

    return {
      code: team.code,
      name: team.name,
      project: team.project,
      averageRating: exactMean !== null ? round1(exactMean) : null,
      exactMean,
      evaluationCount: evals.length,
      perCriterion,
    };
  });

  summaries.sort((a, b) => {
    if (a.averageRating === null && b.averageRating === null) return a.name.localeCompare(b.name);
    if (a.averageRating === null) return 1;
    if (b.averageRating === null) return -1;
    if (b.averageRating !== a.averageRating) return b.averageRating - a.averageRating;
    return a.name.localeCompare(b.name);
  });

  const ratedTeamsCount = summaries.filter((t) => t.averageRating !== null).length;

  return {
    teams: summaries,
    classAverage: allMeans.length ? round1(average(allMeans)) : null,
    ratedTeamsCount,
    totalEvaluations: allMeans.length,
  };
}

/**
 * Groups rated teams into 1–5 performance tiers so advisers can see how average team ratings
 * are distributed across the class.
 */
export function ratingBandDistribution(teams) {
  const buckets = [
    { id: 'at-risk', label: 'At risk', range: '1.0–1.9', teamCount: 0, teams: [], tone: 'todo' },
    { id: 'needs-support', label: 'Needs support', range: '2.0–2.9', teamCount: 0, teams: [], tone: 'todo' },
    { id: 'satisfactory', label: 'Satisfactory', range: '3.0–3.9', teamCount: 0, teams: [], tone: 'info' },
    { id: 'strong', label: 'Strong', range: '4.0–4.4', teamCount: 0, teams: [], tone: 'done' },
    { id: 'outstanding', label: 'Exemplary', range: '4.5–5.0', teamCount: 0, teams: [], tone: 'done' },
  ];

  for (const team of teams) {
    if (team.averageRating === null) continue;
    const avg = team.averageRating;
    const idx = avg >= 4.5 ? 4 : avg >= 4.0 ? 3 : avg >= 3.0 ? 2 : avg >= 2.0 ? 1 : 0;
    buckets[idx].teamCount += 1;
    buckets[idx].teams.push(team.name);
  }

  return buckets;
}

export const teamSeriesKey = (code) => `team_${String(code ?? '').replace(/[^a-zA-Z0-9_-]/g, '_')}`;

/**
 * Computes temporal trend data of average team ratings and class averages across evaluation periods.
 */
export function teamRatingsTrendOverPeriods(teams, allEvaluationsByTeam, terms = TERMS) {
  const orderedTeams = [...teams].sort((a, b) => a.name.localeCompare(b.name));
  const points = terms.map((period) => {
    const allPeriodMeans = [];
    const point = {
      period,
      classAverage: null,
      evaluationCount: 0,
      ratedTeamsCount: 0,
      teamAverages: {},
      teamCounts: {},
    };

    for (const team of orderedTeams) {
      const teamEvals = (allEvaluationsByTeam?.[team.code] ?? []).filter((e) => e.term === period);
      const means = teamEvals.map((e) => meanOf(e.ratings));
      for (const m of means) allPeriodMeans.push(m);
      const avg = means.length ? round1(average(means)) : null;
      point.teamAverages[team.code] = avg;
      point.teamCounts[team.code] = teamEvals.length;
      point[teamSeriesKey(team.code)] = avg;
      if (avg !== null) point.ratedTeamsCount += 1;
    }

    point.evaluationCount = allPeriodMeans.length;
    point.classAverage = allPeriodMeans.length ? round1(average(allPeriodMeans)) : null;
    return point;
  });

  const teamTrends = orderedTeams.map((team) => {
    const byPeriod: Record<string, any> = {};
    const nonNull = [];
    for (const pt of points) {
      const val = pt.teamAverages[team.code] ?? null;
      byPeriod[pt.period] = val;
      if (val !== null) nonNull.push(val);
    }
    const delta = nonNull.length >= 2 ? round1(nonNull[nonNull.length - 1] - nonNull[0]) : null;
    return {
      code: team.code,
      name: team.name,
      project: team.project,
      seriesKey: teamSeriesKey(team.code),
      byPeriod,
      latestAverage: nonNull.length ? nonNull[nonNull.length - 1] : null,
      delta,
    };
  });

  const ratedClassPoints = points.filter((p) => p.classAverage !== null);
  const classDelta =
    ratedClassPoints.length >= 2
      ? round1(ratedClassPoints[ratedClassPoints.length - 1].classAverage - ratedClassPoints[0].classAverage)
      : null;

  return {
    points,
    teams: teamTrends,
    classDelta,
    ratedPeriodsCount: ratedClassPoints.length,
    totalPeriodsCount: points.length,
    hasAnyEvaluations: points.some((p) => p.evaluationCount > 0),
  };
}

/**
 * Aggregates peer evaluation completion rates across all capstone groups for a given term.
 */
export function classCompletionRates(teams, membersByTeam, evaluationsByTeam) {
  let totalGiven = 0;
  let totalExpected = 0;

  const items = teams.map((team) => {
    const members = membersByTeam?.[team.code] ?? [];
    const evals = evaluationsByTeam?.[team.code] ?? [];
    const rows = summarizeResults(members, evals);
    const comp = completion(rows);
    totalGiven += comp.given;
    totalExpected += comp.expected;

    return {
      code: team.code,
      name: team.name,
      project: team.project,
      memberCount: members.length,
      given: comp.given,
      expected: comp.expected,
      percent: comp.percent,
      plotPercent: Math.min(100, Math.max(0, comp.percent)),
    };
  });

  items.sort((a, b) => {
    const aEligible = a.expected > 0 ? 1 : 0;
    const bEligible = b.expected > 0 ? 1 : 0;
    if (bEligible !== aEligible) return bEligible - aEligible;
    if (b.percent !== a.percent) return b.percent - a.percent;
    return a.name.localeCompare(b.name);
  });

  const eligibleTeamsCount = items.filter((t) => t.expected > 0).length;
  const completedTeamsCount = items.filter((t) => t.expected > 0 && t.percent >= 100).length;

  return {
    teams: items,
    totalGiven,
    totalExpected,
    overallPercent: totalExpected ? Math.round((totalGiven / totalExpected) * 100) : 0,
    eligibleTeamsCount,
    completedTeamsCount,
  };
}

export function toCsv(term, rows, nameOf) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = ['Term', 'Evaluatee', 'Evaluator', ...CRITERIA.map((c) => c.label), 'Overall', 'Strengths', 'Areas to improve'];
  const lines = [header.map(esc).join(',')];
  for (const r of rows) {
    for (const e of r.received) {
      lines.push(
        [
          term,
          r.member.name,
          nameOf(e.evaluatorId),
          ...CRITERIA.map((c) => e.ratings[c.id]),
          overallOf(e.ratings),
          e.strengths,
          e.improvements,
        ]
          .map(esc)
          .join(','),
      );
    }
  }
  return lines.join('\n');
}
