import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  FolderKanban,
  Printer,
  RefreshCw,
  Save,
  Search,
  Users,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';
import ErrorNotice from '../components/ErrorNotice';
import GradeIntegrationChart from '../components/GradeIntegrationChart';
import Spinner from '../components/Spinner';
import TermSwitch from '../components/TermSwitch';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../hooks/useRealtime';
import {
  buildClassGradeOverview,
  buildTeamGradebook,
  DEFAULT_GRADE_CONFIG,
  gradebookToCsv,
  gradeConfigKey,
  validateGradeConfigForm,
} from '../lib/grading';
import { exportGradebookPdf } from '../lib/pdfExport';
import { hasErrors } from '../lib/validation';
import { friendlyError } from '../services/authService';
import { listForTeams, subscribeForTeams } from '../services/evaluationService';
import { listAdviserGradeConfigs, saveGradeConfig, subscribeAdviserGradeConfigs } from '../services/gradeService';
import { listAdviserTeams, subscribeAdviserTeams } from '../services/teamService';
import { listTeamStudentsForTeams, subscribeTeamStudentsForTeams } from '../services/userService';

function statusBadgeProps(status) {
  if (status === 'passed') return { tone: 'done', label: 'Passed' };
  if (status === 'at-risk') return { tone: 'danger', label: 'Below passing' };
  return { tone: 'todo', label: 'Pending peer score' };
}

function clampScaleInput(raw, { integer = false } = {}) {
  if (raw === '') return '';
  const num = Number(raw);
  if (Number.isNaN(num)) return '';
  if (num < 0) return '0';
  if (num > 100) return '100';
  if (integer) return String(Math.round(num));
  return raw;
}

function blockInvalidScaleKey(e, { integer = false } = {}) {
  if (['-', '+', 'e', 'E'].includes(e.key) || (integer && e.key === '.')) {
    e.preventDefault();
  }
}

export default function GradeIntegrationPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [term, setTerm] = useState('Midterm');
  const [teamSearch, setTeamSearch] = useState('');
  const [teamCode, setTeamCode] = useState('');
  const [teamGrade, setTeamGrade] = useState(String(DEFAULT_GRADE_CONFIG.teamGrade));
  const [peerWeight, setPeerWeight] = useState<number | string>(DEFAULT_GRADE_CONFIG.peerWeight);
  const [passingGrade, setPassingGrade] = useState(String(DEFAULT_GRADE_CONFIG.passingGrade));
  const [notes, setNotes] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const refreshInFlightRef = useRef(false);

  const teams = useRealtime(
    (onData, onError) => subscribeAdviserTeams(profile.uid, onData, onError),
    [profile?.uid],
    [],
  );

  const teamList = teams.data ?? [];
  const teamCodesKey = teamList.map((t) => t.code).join(',');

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

  const activeTeam = filteredTeams.find((t) => t.code === teamCode) ?? filteredTeams[0] ?? null;
  const activeCode = activeTeam?.code ?? '';

  const classMembers = useRealtime(
    (onData, onError) =>
      teamList.length ? subscribeTeamStudentsForTeams(teamList.map((t) => t.code), onData, onError) : null,
    [teamCodesKey],
    {},
  );

  const classEvaluations = useRealtime(
    (onData, onError) =>
      teamList.length ? subscribeForTeams(teamList.map((t) => t.code), term, onData, onError) : null,
    [teamCodesKey, term],
    {},
  );

  const gradeConfigs = useRealtime(
    (onData, onError) => subscribeAdviserGradeConfigs(profile.uid, onData, onError),
    [profile?.uid],
    {},
  );

  const savedConfig = activeCode ? (gradeConfigs.data ?? {})[gradeConfigKey(activeCode, term)] ?? null : null;

  useEffect(() => {
    setTeamGrade(String(savedConfig?.teamGrade ?? DEFAULT_GRADE_CONFIG.teamGrade));
    setPeerWeight(savedConfig?.peerWeight ?? DEFAULT_GRADE_CONFIG.peerWeight);
    setPassingGrade(String(savedConfig?.passingGrade ?? DEFAULT_GRADE_CONFIG.passingGrade));
    setNotes(savedConfig?.notes ?? '');
    setFormErrors({});
  }, [activeCode, term, savedConfig?.teamGrade, savedConfig?.peerWeight, savedConfig?.passingGrade, savedConfig?.notes]);

  const draftConfig = useMemo(() => {
    const numBase = Number(teamGrade);
    const numPass = Number(passingGrade);
    return {
      teamGrade:
        teamGrade !== '' && !Number.isNaN(numBase)
          ? Math.min(100, Math.max(0, numBase))
          : DEFAULT_GRADE_CONFIG.teamGrade,
      peerWeight: Math.min(100, Math.max(0, Math.round(Number(peerWeight) || 0))),
      passingGrade:
        passingGrade !== '' && !Number.isNaN(numPass)
          ? Math.min(100, Math.max(0, numPass))
          : DEFAULT_GRADE_CONFIG.passingGrade,
      notes,
    };
  }, [teamGrade, peerWeight, passingGrade, notes]);

  const activeMembers = activeCode ? (classMembers.data ?? {})[activeCode] ?? [] : [];
  const activeEvals = activeCode ? (classEvaluations.data ?? {})[activeCode] ?? [] : [];

  const gradebook = useMemo(
    () =>
      buildTeamGradebook({
        members: activeMembers,
        evaluations: activeEvals,
        config: draftConfig,
      }),
    [activeMembers, activeEvals, draftConfig],
  );

  const classOverview = useMemo(
    () =>
      buildClassGradeOverview({
        teams: filteredTeams,
        membersByTeam: classMembers.data ?? {},
        evaluationsByTeam: classEvaluations.data ?? {},
        configsByKey: gradeConfigs.data ?? {},
        term,
      }),
    [filteredTeams, classMembers.data, classEvaluations.data, gradeConfigs.data, term],
  );

  const refreshFromDatabase = useCallback(async () => {
    if (!profile?.uid || refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;
    setRefreshing(true);
    try {
      const freshTeams = await listAdviserTeams(profile.uid, { fromServer: true });
      teams.applyData(freshTeams);
      const freshCodes = freshTeams.map((t) => t.code);

      const [freshMembers, freshEvals, freshConfigs] = await Promise.all([
        freshCodes.length ? listTeamStudentsForTeams(freshCodes, { fromServer: true }) : Promise.resolve({}),
        freshCodes.length ? listForTeams(freshCodes, term, { fromServer: true }) : Promise.resolve({}),
        listAdviserGradeConfigs(profile.uid, { fromServer: true }),
      ]);

      classMembers.applyData(freshMembers);
      classEvaluations.applyData(freshEvals);
      gradeConfigs.applyData(freshConfigs);
      toast.show('Gradebook data refreshed from the database.', 'success');
    } catch (err) {
      toast.show(friendlyError(err), 'error');
    } finally {
      refreshInFlightRef.current = false;
      setRefreshing(false);
    }
  }, [profile?.uid, term, teams.applyData, classMembers.applyData, classEvaluations.applyData, gradeConfigs.applyData, toast]);

  const saveConfig = async (e) => {
    e.preventDefault();
    if (!activeTeam) return;
    const validation = validateGradeConfigForm({ teamGrade, peerWeight, passingGrade, notes });
    setFormErrors(validation);
    if (hasErrors(validation)) return;

    setSaving(true);
    try {
      await saveGradeConfig({
        teamId: activeTeam.code,
        term,
        adviserId: profile.uid,
        teamGrade: Number(teamGrade),
        peerWeight: Number(peerWeight),
        passingGrade: Number(passingGrade),
        notes,
        teamName: activeTeam.name,
        actorName: profile.name,
      });
      toast.show(`${term} grade settings saved for ${activeTeam.name}.`, 'success');
    } catch (err) {
      toast.show(friendlyError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    if (!activeTeam || !gradebook.rows.length) return;
    const csv = gradebookToCsv({ team: activeTeam, term, gradebook });
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTeam.code}_${term}_capstone_gradebook.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.show('Gradebook CSV downloaded.', 'success');
  };

  const downloadReport = async () => {
    if (!activeTeam || !gradebook.rows.length) return;
    setExportingPdf(true);
    try {
      await exportGradebookPdf({
        team: activeTeam,
        term,
        adviserName: profile.name,
        gradebook,
      });
      toast.show('Printable PDF grade report downloaded.', 'success');
    } catch (err) {
      toast.show(friendlyError(err), 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const printGradebook = () => {
    if (!activeTeam || !gradebook.rows.length) return;
    let printTriggered = false;
    const markTriggered = () => {
      printTriggered = true;
    };
    window.addEventListener('beforeprint', markTriggered, { once: true });
    flushSync(() => {});
    try {
      window.print();
    } catch {
      // Embedded preview frames may disallow window.print()
    }
    window.setTimeout(() => {
      window.removeEventListener('beforeprint', markTriggered);
      if (!printTriggered) {
        toast.show('Print preview is unavailable in embedded frames. Downloading PDF report instead.', 'info');
        void downloadReport();
      }
    }, 300);
  };

  if (teams.loading) return <Spinner label="Loading capstone teams…" />;

  const pageError = teams.error || classMembers.error || classEvaluations.error || gradeConfigs.error;
  const dataLoading = classMembers.loading || classEvaluations.loading || gradeConfigs.loading;

  return (
    <>
      <div className="page-head row between no-print">
        <div>
          <h1>Grade Integration</h1>
          <p>
            Combine team capstone project grades with weighted peer evaluation scores to compute individual student
            grades and 1.00–5.00 equivalents.
          </p>
        </div>

        <div className="toolbar-actions no-print">
          <button
            className="btn secondary sm"
            type="button"
            disabled={refreshing}
            onClick={() => void refreshFromDatabase()}
          >
            <RefreshCw size={15} strokeWidth={1.75} className={refreshing ? 'spin' : undefined} aria-hidden="true" />
            <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>

          {activeTeam && gradebook.rows.length > 0 && (
            <>
              <button className="btn secondary sm" type="button" onClick={printGradebook}>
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
                onClick={downloadReport}
                title="Download a printable PDF report of student grades"
              >
                <FileText size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{exportingPdf ? 'Generating Report…' : 'Download Report'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {activeTeam && (
        <div className="print-only card flat" style={{ marginBottom: '1rem' }}>
          <div className="row between" style={{ marginBottom: '0.35rem' }}>
            <div className="row" style={{ gap: '0.6rem' }}>
              <img src="/sorsu.png" alt="" width={32} height={32} style={{ borderRadius: '999px' }} />
              <div>
                <strong>PeerApirEval — Integrated Capstone Gradebook</strong>
                <div className="small muted">SorSU CICT Bulan Campus · IT Capstone Grading Integration</div>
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
              Formula:{' '}
              <strong>
                Team {100 - draftConfig.peerWeight}% + Peer {draftConfig.peerWeight}%
              </strong>
            </span>
            <span>
              Base Grade: <strong>{draftConfig.teamGrade.toFixed(1)}%</strong>
            </span>
          </div>
        </div>
      )}

      {pageError && (
        <ErrorNotice
          message={pageError}
          onRetry={() => {
            teams.reload();
            classMembers.reload();
            classEvaluations.reload();
            gradeConfigs.reload();
          }}
        />
      )}

      {!teamList.length ? (
        <div className="grid">
          <EmptyState icon={<FolderKanban size={22} strokeWidth={1.75} />}>
            <p style={{ marginBottom: '0.85rem' }}>Create a capstone team first to integrate peer grades.</p>
            <Link className="btn sm" to="/adviser/teams/new">
              Create your first team
            </Link>
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="card flat filters-grid no-print card-enter" style={{ marginBottom: '1.25rem' }}>
            <div className="field" style={{ margin: 0, minWidth: 0 }}>
              <label htmlFor="grade-team-search">Find team</label>
              <div className="search-box" style={{ maxWidth: '100%' }}>
                <Search size={15} strokeWidth={1.75} aria-hidden="true" />
                <input
                  id="grade-team-search"
                  type="search"
                  value={teamSearch}
                  onChange={(e) => setTeamSearch(e.target.value)}
                  placeholder="Search team name or project…"
                />
              </div>
            </div>

            <div className="field" style={{ margin: 0, minWidth: 0 }}>
              <label htmlFor="grade-team-select">
                Team {tq ? `(${filteredTeams.length} of ${teamList.length})` : ''}
              </label>
              <select
                id="grade-team-select"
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
                  No teams match &ldquo;{teamSearch.trim()}&rdquo;.
                </p>
                <button className="btn secondary sm" type="button" onClick={() => setTeamSearch('')}>
                  Clear team search
                </button>
              </EmptyState>
            </div>
          ) : dataLoading ? (
            <Spinner label="Loading grade integration workspace…" />
          ) : (
            <>
              <div className="grid cols-2 stagger-grid" style={{ marginBottom: '1.25rem' }}>
                <section className="card no-print" aria-labelledby="grade-config-title">
                  <div className="row between" style={{ marginBottom: '0.65rem' }}>
                    <div>
                      <h2 id="grade-config-title" style={{ margin: 0 }}>
                        Grading weights &amp; base score
                      </h2>
                      <p className="muted small" style={{ margin: '0.2rem 0 0' }}>
                        Applies to {activeTeam.name} ({term} period)
                      </p>
                    </div>
                    <Badge tone={savedConfig ? 'done' : 'neutral'}>
                      {savedConfig ? (
                        <>
                          <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" />
                          <span>Saved</span>
                        </>
                      ) : (
                        <span>Unsaved default</span>
                      )}
                    </Badge>
                  </div>

                  <form onSubmit={saveConfig} noValidate>
                    <div className="grade-form-grid">
                      <div className={`field ${formErrors.teamGrade ? 'invalid' : ''}`} style={{ marginBottom: 0 }}>
                        <label htmlFor="team-base-grade">Team Base Grade (0–100%)</label>
                        <input
                          id="team-base-grade"
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          value={teamGrade}
                          onKeyDown={(e) => blockInvalidScaleKey(e)}
                          onChange={(e) => setTeamGrade(clampScaleInput(e.target.value))}
                        />
                        {formErrors.teamGrade && <div className="error-msg">{formErrors.teamGrade}</div>}
                      </div>

                      <div className={`field ${formErrors.passingGrade ? 'invalid' : ''}`} style={{ marginBottom: 0 }}>
                        <label htmlFor="passing-threshold">Passing Grade (0–100%)</label>
                        <input
                          id="passing-threshold"
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          value={passingGrade}
                          onKeyDown={(e) => blockInvalidScaleKey(e)}
                          onChange={(e) => setPassingGrade(clampScaleInput(e.target.value))}
                        />
                        {formErrors.passingGrade && <div className="error-msg">{formErrors.passingGrade}</div>}
                      </div>
                    </div>

                    <div className={`field ${formErrors.peerWeight ? 'invalid' : ''}`} style={{ marginTop: '0.85rem' }}>
                      <div className="label-row">
                        <label htmlFor="peer-weight-range" style={{ marginBottom: 0 }}>
                          Peer Evaluation Weight (0–100%)
                        </label>
                        <span className="mono small" style={{ fontWeight: 700 }}>
                          Team {100 - draftConfig.peerWeight}% · Peer {draftConfig.peerWeight}%
                        </span>
                      </div>
                      <div className="grade-weight-row">
                        <input
                          id="peer-weight-range"
                          type="range"
                          min="0"
                          max="100"
                          step="5"
                          value={peerWeight === '' ? 0 : peerWeight}
                          onChange={(e) => setPeerWeight(Math.min(100, Math.max(0, Math.round(Number(e.target.value)))))}
                        />
                        <input
                          type="number"
                          aria-label="Peer evaluation weight percentage"
                          min="0"
                          max="100"
                          step="1"
                          value={peerWeight}
                          onKeyDown={(e) => blockInvalidScaleKey(e, { integer: true })}
                          onChange={(e) => {
                            const next = clampScaleInput(e.target.value, { integer: true });
                            setPeerWeight(next === '' ? '' : Number(next));
                          }}
                        />
                      </div>
                      {formErrors.peerWeight && <div className="error-msg">{formErrors.peerWeight}</div>}
                    </div>

                    <div className={`field ${formErrors.notes ? 'invalid' : ''}`} style={{ marginBottom: '0.85rem' }}>
                      <label htmlFor="grade-notes">
                        Grading notes <span className="hint">(optional)</span>
                      </label>
                      <input
                        id="grade-notes"
                        type="text"
                        maxLength={300}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="e.g. Oral defense rubric + sprint deliverables"
                      />
                      {formErrors.notes && <div className="error-msg">{formErrors.notes}</div>}
                    </div>

                    <div className="row between" style={{ gap: '0.65rem' }}>
                      <span className="small muted">
                        Formula: Base × {100 - draftConfig.peerWeight}% + Peer × {draftConfig.peerWeight}%
                      </span>
                      <button className="btn sm" type="submit" disabled={saving}>
                        <Save size={15} strokeWidth={1.75} aria-hidden="true" />
                        <span>{saving ? 'Saving…' : 'Save grade settings'}</span>
                      </button>
                    </div>
                  </form>
                </section>

                <section className="card" aria-labelledby="grade-summary-title">
                  <div className="row between" style={{ marginBottom: '0.5rem' }}>
                    <h2 id="grade-summary-title" style={{ margin: 0 }}>
                      Team grade overview
                    </h2>
                    <Badge tone={gradebook.stats.averageIntegrated !== null && gradebook.stats.averageIntegrated >= draftConfig.passingGrade ? 'done' : 'info'}>
                      <Award size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span className="mono">
                        {gradebook.stats.averageIntegrated !== null
                          ? `${gradebook.stats.averageIntegrated.toFixed(1)}% (${gradebook.stats.averageEquivalent?.grade})`
                          : 'Pending'}
                      </span>
                    </Badge>
                  </div>

                  <p className="muted small" style={{ marginBottom: '0.85rem' }}>
                    Live preview updates automatically as you adjust base grade or peer evaluation weight. Only advisers
                    can access integrated capstone grades.
                  </p>

                  <div className="grade-kpi-grid">
                    <div className="grade-kpi">
                      <span className="muted small">Team Base</span>
                      <strong className="mono">{draftConfig.teamGrade.toFixed(1)}%</strong>
                    </div>
                    <div className="grade-kpi">
                      <span className="muted small">Team Peer Avg</span>
                      <strong className="mono">
                        {gradebook.stats.teamPeerAvg !== null ? `${gradebook.stats.teamPeerAvg.toFixed(1)} / 5.0` : '—'}
                      </strong>
                    </div>
                    <div className="grade-kpi">
                      <span className="muted small">Passed</span>
                      <strong className="mono" style={{ color: 'var(--success)' }}>
                        {gradebook.stats.passedCount}/{gradebook.stats.memberCount}
                      </strong>
                    </div>
                    <div className="grade-kpi">
                      <span className="muted small">Below Passing</span>
                      <strong
                        className="mono"
                        style={{ color: gradebook.stats.atRiskCount > 0 ? 'var(--danger)' : 'var(--text)' }}
                      >
                        {gradebook.stats.atRiskCount}
                      </strong>
                    </div>
                  </div>

                  <div className="metric-strip" style={{ marginTop: '0.85rem' }}>
                    <span>
                      Rated students:{' '}
                      <strong>
                        {gradebook.stats.ratedCount}/{gradebook.stats.memberCount}
                      </strong>
                    </span>
                    <span>
                      Pending peer scores: <strong>{gradebook.stats.pendingCount}</strong>
                    </span>
                    <span>
                      Passing cutoff: <strong>{draftConfig.passingGrade.toFixed(1)}%</strong>
                    </span>
                  </div>
                </section>
              </div>

              {gradebook.rows.length === 0 ? (
                <div className="grid">
                  <EmptyState icon={<Users size={22} strokeWidth={1.75} />}>
                    This team has no student members yet. Add students to compute integrated grades.
                  </EmptyState>
                </div>
              ) : (
                <>
                  <GradeIntegrationChart gradebook={gradebook} teamName={activeTeam.name} term={term} />

                  <section className="card-enter" aria-labelledby="gradebook-table-title" style={{ marginBottom: '1.5rem' }}>
                    <div className="row between" style={{ marginBottom: '0.65rem' }}>
                      <div>
                        <h2 id="gradebook-table-title" style={{ margin: 0 }}>
                          Individual integrated gradebook — {activeTeam.name}
                        </h2>
                        <p className="muted small" style={{ margin: '0.2rem 0 0' }}>
                          Peer Score % converts 1–5 ratings linearly ((avg / 5) × 100); Contribution Index compares each
                          member against their team&apos;s peer mean.
                        </p>
                      </div>
                    </div>

                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Student</th>
                            <th className="num">Peer Avg</th>
                            <th className="num">Peer %</th>
                            <th className="num">Contrib.</th>
                            <th className="num">Base %</th>
                            <th className="num">Integrated %</th>
                            <th className="num">PH Grade</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {gradebook.rows.map((row) => {
                            const statusMeta = statusBadgeProps(row.status);
                            return (
                              <tr key={row.member.uid} className={row.needsAttention || row.status === 'at-risk' ? 'row-attention' : undefined}>
                                <td>
                                  <div className="row" style={{ flexWrap: 'nowrap' }}>
                                    <Avatar name={row.member.name} photoUrl={row.member.photoUrl} size="sm" />
                                    <div>
                                      <div className="row" style={{ gap: '0.35rem', flexWrap: 'nowrap' }}>
                                        <strong>{row.member.name}</strong>
                                        {row.needsAttention && (
                                          <span
                                            className="score-alert-icon"
                                            title="Average peer score below 2.0"
                                            aria-label="Needs attention: average peer score below 2.0"
                                          >
                                            <AlertTriangle size={14} strokeWidth={2} aria-hidden="true" />
                                          </span>
                                        )}
                                      </div>
                                      <span className="muted small">
                                        {row.member.studentId ? `${row.member.studentId} · ` : ''}
                                        {row.member.projectRole}
                                      </span>
                                    </div>
                                  </div>
                                </td>
                                <td className="num mono">
                                  {row.peerAvg !== null ? row.peerAvg.toFixed(1) : '—'}
                                </td>
                                <td className="num mono">
                                  {row.peerPercent !== null ? `${row.peerPercent.toFixed(1)}%` : '—'}
                                </td>
                                <td className="num mono">
                                  {row.contributionIndex !== null ? `${row.contributionIndex.toFixed(2)}×` : '—'}
                                </td>
                                <td className="num mono">{row.teamGrade.toFixed(1)}%</td>
                                <td className="num">
                                  {row.integratedPercent !== null ? (
                                    <strong className="mono">{row.integratedPercent.toFixed(1)}%</strong>
                                  ) : (
                                    <span className="muted small">Pending</span>
                                  )}
                                </td>
                                <td className="num">
                                  {row.phGrade ? (
                                    <span className="mono" style={{ fontWeight: 700 }}>
                                      {row.phGrade.grade}
                                    </span>
                                  ) : (
                                    <span className="muted">—</span>
                                  )}
                                </td>
                                <td>
                                  <Badge tone={statusMeta.tone}>
                                    {row.status === 'passed' ? (
                                      <CheckCircle2 size={13} strokeWidth={1.75} aria-hidden="true" />
                                    ) : row.status === 'at-risk' ? (
                                      <AlertTriangle size={13} strokeWidth={1.75} aria-hidden="true" />
                                    ) : (
                                      <Clock size={13} strokeWidth={1.75} aria-hidden="true" />
                                    )}
                                    <span>{statusMeta.label}</span>
                                  </Badge>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="print-only print-signature-row">
                      <div>
                        <span className="small muted">Prepared &amp; Verified by:</span>
                        <div className="print-signature-line">{profile.name}</div>
                        <span className="small muted">Capstone Adviser · SorSU CICT Bulan Campus</span>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span className="small muted">Formula Applied:</span>
                        <div className="mono small" style={{ fontWeight: 700, marginTop: '0.25rem' }}>
                          Team {100 - draftConfig.peerWeight}% + Peer {draftConfig.peerWeight}% (Pass {draftConfig.passingGrade.toFixed(1)}%)
                        </div>
                      </div>
                    </div>
                  </section>
                </>
              )}

              <section className="card-enter no-print" aria-labelledby="class-grade-overview-title">
                <h2 id="class-grade-overview-title" style={{ marginBottom: '0.55rem' }}>
                  All capstone groups ({term})
                </h2>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Team</th>
                        <th className="num">Members</th>
                        <th className="num">Base %</th>
                        <th className="num">Peer Wt</th>
                        <th className="num">Team Peer Avg</th>
                        <th className="num">Mean Grade %</th>
                        <th className="num">PH Equiv.</th>
                        <th>Config</th>
                      </tr>
                    </thead>
                    <tbody>
                      {classOverview.map((item) => {
                        const isSelected = item.team.code === activeCode;
                        return (
                          <tr
                            key={item.team.code}
                            onClick={() => setTeamCode(item.team.code)}
                            style={{
                              cursor: 'pointer',
                              background: isSelected ? 'var(--primary-soft)' : undefined,
                            }}
                          >
                            <td>
                              <strong>{item.team.name}</strong>
                              <div className="muted small">{item.team.code}</div>
                            </td>
                            <td className="num mono">
                              {item.stats.ratedCount}/{item.stats.memberCount}
                            </td>
                            <td className="num mono">{item.config.teamGrade.toFixed(1)}%</td>
                            <td className="num mono">{item.config.peerWeight}%</td>
                            <td className="num mono">
                              {item.stats.teamPeerAvg !== null ? item.stats.teamPeerAvg.toFixed(1) : '—'}
                            </td>
                            <td className="num mono">
                              {item.stats.averageIntegrated !== null
                                ? `${item.stats.averageIntegrated.toFixed(1)}%`
                                : 'Pending'}
                            </td>
                            <td className="num mono">
                              {item.stats.averageEquivalent ? item.stats.averageEquivalent.grade : '—'}
                            </td>
                            <td>
                              <Badge tone={item.isSaved ? 'done' : 'neutral'}>
                                <span>{item.isSaved ? 'Saved' : 'Default'}</span>
                              </Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </>
  );
}
