import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  FolderKanban,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import Badge, { toneForScore } from '../components/Badge';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import ErrorNotice from '../components/ErrorNotice';
import EvaluationCard from '../components/EvaluationCard';
import ProgressBar from '../components/ProgressBar';
import ResultsTable from '../components/ResultsTable';
import Spinner from '../components/Spinner';
import TeamCompletionChart from '../components/TeamCompletionChart';
import TeamRatingsChart from '../components/TeamRatingsChart';
import TeamTrendLineChart from '../components/TeamTrendLineChart';
import TermSwitch from '../components/TermSwitch';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../hooks/useRealtime';
import {
  formatDeadlineLabel,
  fromDateTimeLocalValue,
  getDeadlineForTerm,
  toDateTimeLocalValue,
} from '../lib/deadline';
import { CRITERIA } from '../lib/peer';
import { exportTeamSummaryPdf } from '../lib/pdfExport';
import {
  classCompletionRates,
  classTeamRatings,
  completion,
  isBelowAttentionThreshold,
  LOW_SCORE_THRESHOLD,
  overallOf,
  studentAverageFromReceived,
  summarizeResults,
  teamRatingsTrendOverPeriods,
  teamSummary,
  toCsv,
} from '../lib/stats';
import { friendlyError } from '../services/authService';
import {
  deleteEvaluation,
  listAllTermsForTeams,
  listForTeam,
  listForTeams,
  subscribeAllTermsForTeams,
  subscribeForTeam,
  subscribeForTeams,
} from '../services/evaluationService';
import {
  listAdviserTeams,
  subscribeAdviserTeams,
  updateAllTeamsDeadline,
  updateTeamDeadline,
} from '../services/teamService';
import {
  listTeamStudents,
  listTeamStudentsForTeams,
  subscribeTeamStudents,
  subscribeTeamStudentsForTeams,
} from '../services/userService';

const POLL_INTERVAL_MS = 30_000;

export default function AdviserResultsPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [term, setTerm] = useState('Midterm');
  const [teamSearch, setTeamSearch] = useState('');
  const [teamCode, setTeamCode] = useState('');
  const [search, setSearch] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [printFallbackOpen, setPrintFallbackOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastManualSync, setLastManualSync] = useState(null);
  const [deadlineInput, setDeadlineInput] = useState('');
  const [savingDeadline, setSavingDeadline] = useState(false);
  const printDialogRef = useRef(null);
  const refreshInFlightRef = useRef(false);

  const teams = useRealtime(
    (onData, onError) => subscribeAdviserTeams(profile.uid, onData, onError),
    [profile?.uid],
    [],
  );

  const teamList = teams.data ?? [];
  const tq = teamSearch.trim().toLowerCase();
  const filteredTeams = useMemo(
    () =>
      tq
        ? teamList.filter(
            (t) =>
              t.name.toLowerCase().includes(tq) ||
              t.project.toLowerCase().includes(tq) ||
              t.code.toLowerCase().includes(tq),
          )
        : teamList,
    [teamList, tq],
  );

  const teamCodesKey = teamList.map((t) => t.code).join(',');
  const activeTeam = filteredTeams.find((t) => t.code === teamCode) ?? filteredTeams[0] ?? null;
  const activeCode = activeTeam?.code ?? '';
  const activeTeamDeadline = getDeadlineForTerm(activeTeam, term);

  useEffect(() => {
    setDeadlineInput(toDateTimeLocalValue(activeTeamDeadline));
  }, [activeCode, term, activeTeamDeadline?.getTime()]);

  const classEvaluations = useRealtime(
    (onData, onError) =>
      teamList.length ? subscribeForTeams(teamList.map((t) => t.code), term, onData, onError) : null,
    [teamCodesKey, term],
    {},
  );

  const allTermEvaluations = useRealtime(
    (onData, onError) =>
      teamList.length ? subscribeAllTermsForTeams(teamList.map((t) => t.code), onData, onError) : null,
    [teamCodesKey],
    {},
  );

  const classMembers = useRealtime(
    (onData, onError) =>
      teamList.length ? subscribeTeamStudentsForTeams(teamList.map((t) => t.code), onData, onError) : null,
    [teamCodesKey],
    {},
  );

  const members = useRealtime(
    (onData, onError) => (activeCode ? subscribeTeamStudents(activeCode, onData, onError) : null),
    [activeCode],
    [],
  );

  const evaluations = useRealtime(
    (onData, onError) => (activeCode ? subscribeForTeam(activeCode, term, onData, onError) : null),
    [activeCode, term],
    [],
  );

  const fetchLatestFromDatabase = useCallback(
    async (manual = false) => {
      if (!profile?.uid || refreshInFlightRef.current) return;
      refreshInFlightRef.current = true;
      setRefreshing(true);
      try {
        const freshTeams = await listAdviserTeams(profile.uid, { fromServer: true });
        teams.applyData(freshTeams);

        const freshCodes = freshTeams.map((t) => t.code);
        const selectedTeam =
          freshTeams.find((t) => t.code === activeCode) ?? freshTeams.find((t) => t.code === teamCode) ?? freshTeams[0];
        const targetCode = selectedTeam?.code ?? '';

        const [freshClassEvals, freshAllTermEvals, freshClassMembers, freshMembers, freshTeamEvals] = await Promise.all([
          freshCodes.length ? listForTeams(freshCodes, term, { fromServer: true }) : Promise.resolve({}),
          freshCodes.length ? listAllTermsForTeams(freshCodes, { fromServer: true }) : Promise.resolve({}),
          freshCodes.length ? listTeamStudentsForTeams(freshCodes, { fromServer: true }) : Promise.resolve({}),
          targetCode ? listTeamStudents(targetCode, { fromServer: true }) : Promise.resolve([]),
          targetCode ? listForTeam(targetCode, term, { fromServer: true }) : Promise.resolve([]),
        ]);

        classEvaluations.applyData(freshClassEvals);
        allTermEvaluations.applyData(freshAllTermEvals);
        classMembers.applyData(freshClassMembers);
        if (targetCode) {
          members.applyData(freshMembers);
          evaluations.applyData(freshTeamEvals);
        }

        setLastManualSync(new Date());
        if (manual) {
          toast.show('Latest evaluation data loaded from the database.', 'success');
        }
      } catch (err) {
        if (manual) {
          toast.show(friendlyError(err), 'error');
        }
      } finally {
        refreshInFlightRef.current = false;
        setRefreshing(false);
      }
    },
    [
      profile?.uid,
      activeCode,
      teamCode,
      term,
      teams.applyData,
      classEvaluations.applyData,
      allTermEvaluations.applyData,
      classMembers.applyData,
      members.applyData,
      evaluations.applyData,
      toast,
    ],
  );

  useEffect(() => {
    if (!autoRefresh || !profile?.uid) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchLatestFromDatabase(false);
      }
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [autoRefresh, profile?.uid, fetchLatestFromDatabase]);

  const classSummary = useMemo(
    () => classTeamRatings(filteredTeams, classEvaluations.data ?? {}),
    [filteredTeams, classEvaluations.data],
  );

  const completionSummary = useMemo(
    () => classCompletionRates(filteredTeams, classMembers.data ?? {}, classEvaluations.data ?? {}),
    [filteredTeams, classMembers.data, classEvaluations.data],
  );

  const trendSummary = useMemo(
    () => teamRatingsTrendOverPeriods(filteredTeams, allTermEvaluations.data ?? {}),
    [filteredTeams, allTermEvaluations.data],
  );

  const memberList = members.data ?? [];
  const evalList = evaluations.data ?? [];
  const allRows = summarizeResults(memberList, evalList);
  const q = search.trim().toLowerCase();
  const rows = q ? allRows.filter((r) => r.member.name.toLowerCase().includes(q)) : allRows;
  const comp = completion(allRows);
  const summary = teamSummary(evalList);
  const attentionCount = allRows.filter((r) => isBelowAttentionThreshold(studentAverageFromReceived(r.received))).length;
  const latestTimestamp =
    lastManualSync ??
    evaluations.lastUpdated ??
    classEvaluations.lastUpdated ??
    classMembers.lastUpdated ??
    allTermEvaluations.lastUpdated ??
    teams.lastUpdated;

  const nameOf = (uid) => memberList.find((m) => m.uid === uid)?.name ?? 'Former member';

  useEffect(() => {
    const onBeforePrint = () => setIsPrinting(true);
    const onAfterPrint = () => setIsPrinting(false);
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, []);

  useEffect(() => {
    const d = printDialogRef.current;
    if (!d) return;
    if (printFallbackOpen && !d.open) d.showModal();
    if (!printFallbackOpen && d.open) d.close();
  }, [printFallbackOpen]);

  const exportCsv = () => {
    if (!allRows.length) return;
    const csv = toCsv(term, allRows, nameOf);
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeCode}_${term}_peer_evaluations.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.show('CSV report downloaded.', 'success');
  };

  const exportPdf = async () => {
    if (!activeTeam || !allRows.length) return;
    setExportingPdf(true);
    try {
      await exportTeamSummaryPdf({
        team: activeTeam,
        term,
        adviserName: profile.name,
        rows: allRows,
        summary,
        completion: comp,
      });
      toast.show('PDF summary downloaded.', 'success');
    } catch (err) {
      toast.show(friendlyError(err), 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const printReport = () => {
    if (!activeTeam || !allRows.length) return;
    let printTriggered = false;
    const markTriggered = () => {
      printTriggered = true;
    };
    window.addEventListener('beforeprint', markTriggered, { once: true });
    flushSync(() => setIsPrinting(true));

    try {
      window.print();
    } catch {
      // Sandboxed preview frames may disallow window.print()
    }

    window.setTimeout(() => {
      window.removeEventListener('beforeprint', markTriggered);
      if (!printTriggered) {
        setIsPrinting(false);
        setPrintFallbackOpen(true);
      }
    }, 300);
  };

  const saveDeadline = async (applyAll = false) => {
    if (!activeTeam) return;
    const parsed = deadlineInput ? fromDateTimeLocalValue(deadlineInput) : null;
    if (deadlineInput && !parsed) {
      toast.show('Please enter a valid deadline date and time.', 'error');
      return;
    }
    setSavingDeadline(true);
    try {
      const actor = { uid: profile.uid, name: profile.name, teamName: activeTeam.name };
      if (applyAll) {
        await updateAllTeamsDeadline(teamList, term, parsed, actor);
        toast.show(
          parsed
            ? `${term} deadline applied to all ${teamList.length} team(s).`
            : `${term} deadline cleared across all teams.`,
          'success',
        );
      } else {
        await updateTeamDeadline(activeTeam.code, term, parsed, actor);
        toast.show(
          parsed
            ? `${term} deadline saved for ${activeTeam.name}.`
            : `${term} deadline cleared for ${activeTeam.name}.`,
          'success',
        );
      }
    } catch (err) {
      toast.show(friendlyError(err), 'error');
    } finally {
      setSavingDeadline(false);
    }
  };

  const removeEval = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteEvaluation(toDelete.id, {
        actorId: profile.uid,
        actorName: profile.name,
        actorRole: 'adviser',
        teamId: toDelete.teamId,
        term: toDelete.term,
        evaluatorName: nameOf(toDelete.evaluatorId),
        evaluateeName: nameOf(toDelete.evaluateeId),
      });
      toast.show('Evaluation removed.', 'success');
      setToDelete(null);
    } catch (err) {
      toast.show(friendlyError(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (teams.loading) return <Spinner label="Loading your capstone teams…" />;

  const resultsLoading = Boolean(activeCode) && (members.loading || evaluations.loading);
  const resultsError = members.error || evaluations.error;

  return (
    <>
      <div className="page-head row between no-print">
        <div>
          <h1>Evaluation Results</h1>
          <p>
            Review live peer evaluation scores and feedback per team and term. Only advisers can view these results.
          </p>
          {latestTimestamp && (
            <div className="sync-meta small muted tabular-nums">
              Updated {latestTimestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              <span aria-hidden="true"> · </span>
              <span>{autoRefresh ? 'Auto-refresh every 30s' : 'Auto-refresh paused'}</span>
            </div>
          )}
        </div>

        <div className="toolbar-actions no-print">
          <button
            className="btn secondary sm"
            type="button"
            disabled={refreshing}
            onClick={() => void fetchLatestFromDatabase(true)}
            title="Fetch latest evaluation data from the database"
          >
            <RefreshCw size={15} strokeWidth={1.75} className={refreshing ? 'spin' : undefined} aria-hidden="true" />
            <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>

          <button
            className="btn ghost sm"
            type="button"
            aria-pressed={autoRefresh}
            onClick={() => setAutoRefresh((v) => !v)}
            title="Toggle automatic 30-second refresh"
          >
            <Clock size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>{autoRefresh ? 'Auto: On' : 'Auto: Off'}</span>
          </button>

          {activeTeam && allRows.length > 0 && (
            <>
              <button
                className="btn secondary sm"
                type="button"
                onClick={printReport}
                title="Print team evaluation report"
              >
                <Printer size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Print</span>
              </button>
              <button className="btn secondary sm" type="button" onClick={exportCsv}>
                <Download size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Export CSV</span>
              </button>
              <button
                className="btn sm"
                type="button"
                disabled={exportingPdf}
                onClick={exportPdf}
                title="Download team evaluation summary as PDF"
              >
                <FileText size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{exportingPdf ? 'Exporting PDF…' : 'Export PDF'}</span>
              </button>
            </>
          )}
          <Link
            className="btn secondary sm"
            to="/adviser/grades"
            title="Combine team base grades with peer evaluation weights"
          >
            <Award size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Grade Integration</span>
          </Link>
        </div>
      </div>

      {activeTeam && (
        <div className="print-only card flat" style={{ marginBottom: '1rem' }}>
          <div className="row between" style={{ marginBottom: '0.35rem' }}>
            <div className="row" style={{ gap: '0.6rem' }}>
              <img src="/sorsu.png" alt="" width={32} height={32} style={{ borderRadius: '999px' }} />
              <div>
                <strong>PeerApirEval — Team Evaluation Summary</strong>
                <div className="small muted">SorSU CICT Bulan Campus · IT Capstone Peer Evaluation</div>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <strong className="small">{term} Period</strong>
              <div className="small muted">Printed {new Date().toLocaleDateString()}</div>
            </div>
          </div>
          <div className="metric-strip">
            <span>
              Team: <strong>{activeTeam.name}</strong> ({activeTeam.code})
            </span>
            <span>
              Project: <strong>{activeTeam.project}</strong>
            </span>
            <span>
              Adviser: <strong>{profile.name}</strong>
            </span>
          </div>
        </div>
      )}

      {teams.error && <ErrorNotice message={teams.error} onRetry={teams.reload} />}

      {!teamList.length ? (
        <div className="grid">
          <EmptyState icon={<FolderKanban size={22} strokeWidth={1.75} />}>
            <p style={{ marginBottom: '0.85rem' }}>You have not created any teams yet.</p>
            <Link className="btn sm" to="/adviser/teams/new">
              Create your first team
            </Link>
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="card flat filters-grid no-print card-enter" style={{ marginBottom: '1.25rem' }}>
            <div className="field" style={{ margin: 0, minWidth: 0 }}>
              <label htmlFor="team-search">Find team</label>
              <div className="search-box" style={{ maxWidth: '100%' }}>
                <Search size={15} strokeWidth={1.75} aria-hidden="true" />
                <input
                  id="team-search"
                  type="search"
                  aria-label="Search teams by name, project title, or code"
                  value={teamSearch}
                  onChange={(e) => setTeamSearch(e.target.value)}
                  placeholder="Search team name or project…"
                />
              </div>
            </div>

            <div className="field" style={{ margin: 0, minWidth: 0 }}>
              <label htmlFor="team-select">
                Team {tq ? `(${filteredTeams.length} of ${teamList.length})` : ''}
              </label>
              <select
                id="team-select"
                value={activeCode}
                onChange={(e) => setTeamCode(e.target.value)}
                disabled={filteredTeams.length === 0}
              >
                {filteredTeams.length === 0 ? (
                  <option value="">No matching teams</option>
                ) : (
                  filteredTeams.map((t) => (
                    <option key={t.code} value={t.code}>
                      {t.name} — {t.project}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="filters-term">
              <span className="label">Period</span>
              <TermSwitch value={term} onChange={setTerm} />
            </div>
          </div>

          {filteredTeams.length === 0 ? (
            <div className="grid">
              <EmptyState icon={<Search size={22} strokeWidth={1.75} />}>
                <p style={{ marginBottom: '0.85rem' }}>
                  No teams match &ldquo;{teamSearch.trim()}&rdquo; by team name, project title, or code.
                </p>
                <button className="btn secondary sm" type="button" onClick={() => setTeamSearch('')}>
                  Clear team search
                </button>
              </EmptyState>
            </div>
          ) : (
            <>
              <TeamRatingsChart
                summary={classSummary}
                term={term}
                activeTeamCode={activeCode}
                onSelectTeam={setTeamCode}
                loading={classEvaluations.loading}
                error={classEvaluations.error}
                onRetry={classEvaluations.reload}
              />

              <TeamCompletionChart
                summary={completionSummary}
                term={term}
                activeTeamCode={activeCode}
                onSelectTeam={setTeamCode}
                loading={classMembers.loading || classEvaluations.loading}
                error={classMembers.error || classEvaluations.error}
                onRetry={() => {
                  classMembers.reload();
                  classEvaluations.reload();
                }}
              />

              <TeamTrendLineChart
                trend={trendSummary}
                activeTeamCode={activeCode}
                onSelectTeam={setTeamCode}
                loading={allTermEvaluations.loading}
                error={allTermEvaluations.error}
                onRetry={allTermEvaluations.reload}
              />

              {activeTeam && (
                <section className="card flat no-print card-enter" aria-labelledby="period-deadline-title" style={{ marginBottom: '1.25rem' }}>
                  <div className="row between" style={{ marginBottom: '0.55rem' }}>
                    <div>
                      <h2 id="period-deadline-title" className="row" style={{ margin: 0, gap: '0.45rem' }}>
                        <CalendarClock size={18} strokeWidth={1.75} className="muted" aria-hidden="true" />
                        <span>{term} submission deadline</span>
                      </h2>
                      <p className="muted small" style={{ margin: '0.2rem 0 0' }}>
                        {activeTeamDeadline
                          ? `Current deadline for ${activeTeam.name}: ${formatDeadlineLabel(activeTeamDeadline)}`
                          : `No ${term} deadline set for ${activeTeam.name}. Setting one displays a live countdown timer on student dashboards.`}
                      </p>
                    </div>
                  </div>
                  <div className="deadline-editor-row">
                    <input
                      type="datetime-local"
                      aria-label={`${term} submission deadline for ${activeTeam.name}`}
                      value={deadlineInput}
                      onChange={(e) => setDeadlineInput(e.target.value)}
                      disabled={savingDeadline}
                    />
                    <button
                      type="button"
                      className="btn sm"
                      disabled={savingDeadline}
                      onClick={() => void saveDeadline(false)}
                    >
                      {savingDeadline ? 'Saving…' : 'Save for team'}
                    </button>
                    {teamList.length > 1 && (
                      <button
                        type="button"
                        className="btn secondary sm"
                        disabled={savingDeadline}
                        onClick={() => void saveDeadline(true)}
                      >
                        Apply to all {teamList.length} teams
                      </button>
                    )}
                    {(deadlineInput || activeTeamDeadline) && (
                      <button
                        type="button"
                        className="btn ghost sm"
                        disabled={savingDeadline}
                        onClick={() => setDeadlineInput('')}
                      >
                        Clear field
                      </button>
                    )}
                  </div>
                </section>
              )}

              {resultsError && (
                <ErrorNotice
                  message={resultsError}
                  onRetry={() => {
                    members.reload();
                    evaluations.reload();
                  }}
                />
              )}

              {resultsLoading ? (
                <Spinner label="Loading evaluation results…" />
              ) : allRows.length === 0 ? (
                <div className="grid">
                  <EmptyState icon={<Users size={22} strokeWidth={1.75} />}>
                    This team has no student members yet. Share the team code{' '}
                    <strong className="mono">{activeCode}</strong> so students can register or join.
                  </EmptyState>
                </div>
              ) : (
                <>
                  <div className="grid cols-2 stagger-grid" style={{ marginBottom: '1.25rem' }}>
                    <section className="card" aria-labelledby="comp-title">
                      <div className="row between" style={{ marginBottom: '0.5rem' }}>
                        <h2 id="comp-title" style={{ margin: 0 }}>
                          Submission progress
                        </h2>
                        <Badge tone={comp.percent === 100 ? 'done' : 'todo'}>
                          {comp.percent === 100 ? (
                            <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" />
                          ) : (
                            <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
                          )}
                          <span className="tabular-nums">
                            {comp.given} / {comp.expected} submitted ({comp.percent}%)
                          </span>
                        </Badge>
                      </div>
                      <div style={{ margin: '0.65rem 0 0.85rem' }}>
                        <ProgressBar percent={comp.percent} labelledBy="comp-title" />
                      </div>
                      <div className="metric-strip">
                        {allRows.map((r) => (
                          <span key={r.member.uid}>
                            {r.member.name.split(' ')[0]}:{' '}
                            <strong>
                              {r.given}/{r.expected}
                            </strong>
                          </span>
                        ))}
                      </div>
                    </section>

                    <section className="card" aria-labelledby="summary-title">
                      <div className="row between" style={{ marginBottom: '0.5rem' }}>
                        <h2 id="summary-title" style={{ margin: 0 }}>
                          Team criterion summary
                        </h2>
                        <Badge tone={toneForScore(summary.overall)}>
                          <span>Team avg:</span>
                          <span className="mono">{summary.overall !== null ? summary.overall.toFixed(1) : '—'}</span>
                        </Badge>
                      </div>
                      <p className="muted small" style={{ marginBottom: '0.75rem' }}>
                        Based on <span className="tabular-nums">{summary.totalEvaluations}</span> evaluation(s) in {term}.
                      </p>
                      <div className="metric-strip">
                        {CRITERIA.map((c) => (
                          <span key={c.id}>
                            {c.label}:{' '}
                            <strong>
                              {summary.perCriterion[c.id] !== null ? summary.perCriterion[c.id].toFixed(1) : '—'}
                            </strong>
                          </span>
                        ))}
                      </div>
                    </section>
                  </div>

                  <section className="card-enter" aria-labelledby="res-title">
                    <div className="row between" style={{ marginBottom: '0.75rem' }}>
                      <div>
                        <h2 id="res-title" style={{ margin: 0 }}>
                          Average ratings received (1–5)
                        </h2>
                        {attentionCount > 0 && (
                          <p
                            className="small"
                            style={{
                              margin: '0.2rem 0 0',
                              color: 'var(--danger)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              fontWeight: 600,
                            }}
                          >
                            <AlertTriangle size={14} strokeWidth={2} aria-hidden="true" />
                            <span>
                              {attentionCount} student{attentionCount === 1 ? '' : 's'} below {LOW_SCORE_THRESHOLD.toFixed(1)} threshold
                            </span>
                          </p>
                        )}
                      </div>
                      <div className="search-box no-print">
                        <Search size={15} strokeWidth={1.75} aria-hidden="true" />
                        <input
                          type="search"
                          aria-label="Filter students"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Filter students…"
                        />
                      </div>
                    </div>
                    <p className="mobile-table-hint small muted no-print">
                      Swipe horizontally across the table to inspect all 6 criteria.
                    </p>
                    <ResultsTable rows={rows} teamName={activeTeam?.name} />
                  </section>

                  <section className="card-enter" style={{ marginTop: '1.5rem' }} aria-labelledby="det-title">
                    <h2 id="det-title">Details per student</h2>
                    {rows.map((r) => {
                      const avgScore = studentAverageFromReceived(r.received);
                      const needsAttention = isBelowAttentionThreshold(avgScore);
                      return (
                        <details key={r.member.uid} open={isPrinting || undefined}>
                          <summary>
                            <span className="row" style={{ gap: '0.4rem', minWidth: 0 }}>
                              {needsAttention && (
                                <span
                                  className="score-alert-icon"
                                  title={`Average peer score below ${LOW_SCORE_THRESHOLD.toFixed(1)}`}
                                  aria-label={`Needs attention: average peer score below ${LOW_SCORE_THRESHOLD.toFixed(1)}`}
                                >
                                  <AlertTriangle size={15} strokeWidth={2} aria-hidden="true" />
                                </span>
                              )}
                              <span>
                                {r.member.name} — <span className="tabular-nums">{r.received.length}</span> evaluation(s)
                                received
                                {avgScore !== null && (
                                  <>
                                    {' '}
                                    · Avg <span className="mono">{avgScore.toFixed(1)}</span>
                                  </>
                                )}
                              </span>
                            </span>
                          </summary>
                        {r.received.length === 0 ? (
                          <p className="muted" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
                            No evaluations received yet.
                          </p>
                        ) : (
                          <div className="stack" style={{ marginTop: '0.75rem' }}>
                            {r.received.map((e) => (
                              <EvaluationCard
                                key={e.id}
                                evaluation={e}
                                title={`From ${nameOf(e.evaluatorId)}`}
                                subtitle={`Overall ${overallOf(e.ratings).toFixed(1)}`}
                                showAvatar={false}
                                actions={
                                  <button
                                    className="btn danger secondary sm no-print"
                                    type="button"
                                    onClick={() => setToDelete(e)}
                                  >
                                    <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                                    <span>Remove</span>
                                  </button>
                                }
                              />
                            ))}
                          </div>
                        )}
                        </details>
                      );
                    })}
                  </section>
                </>
              )}
            </>
          )}
        </>
      )}

      <dialog
        ref={printDialogRef}
        aria-labelledby="print-dlg-title"
        style={{ maxWidth: 'min(720px, 94vw)' }}
        onCancel={(e) => {
          e.preventDefault();
          setPrintFallbackOpen(false);
        }}
      >
        <div className="dialog-body">
          <div className="row between" style={{ marginBottom: '0.75rem' }}>
            <div>
              <h2 id="print-dlg-title" style={{ margin: 0 }}>
                Print Preview — {activeTeam?.name}
              </h2>
              <p className="muted small" style={{ margin: '0.2rem 0 0' }}>
                {activeTeam?.project} · {term} Period
              </p>
            </div>
            <button
              type="button"
              className="btn ghost sm"
              aria-label="Close print preview"
              onClick={() => setPrintFallbackOpen(false)}
            >
              <X size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <p className="muted small" style={{ marginBottom: '0.85rem' }}>
            Browser print dialogs are restricted inside embedded preview frames. Download a print-ready PDF summary
            below, or open the app in a standalone browser tab to print directly with <kbd>Ctrl+P</kbd> /{' '}
            <kbd>Cmd+P</kbd>.
          </p>

          {allRows.length > 0 && <ResultsTable rows={allRows} teamName={activeTeam?.name} />}

          <div className="dialog-actions">
            <button type="button" className="btn ghost" onClick={() => setPrintFallbackOpen(false)}>
              Close
            </button>
            <button
              type="button"
              className="btn"
              disabled={exportingPdf}
              onClick={async () => {
                await exportPdf();
                setPrintFallbackOpen(false);
              }}
            >
              <FileText size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{exportingPdf ? 'Generating PDF…' : 'Download Printable PDF'}</span>
            </button>
          </div>
        </div>
      </dialog>

      <ConfirmDialog
        open={toDelete !== null}
        busy={deleting}
        danger
        title="Remove this evaluation?"
        message={`This will permanently delete the ${term} evaluation written by ${toDelete ? nameOf(toDelete.evaluatorId) : ''} for ${toDelete ? nameOf(toDelete.evaluateeId) : ''}.`}
        confirmText="Remove evaluation"
        onConfirm={removeEval}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
