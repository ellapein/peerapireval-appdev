import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  CheckCircle2,
  Clock,
  Download,
  FileEdit,
  FolderKanban,
  History,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';
import ErrorNotice from '../components/ErrorNotice';
import Spinner from '../components/Spinner';
import TermSwitch from '../components/TermSwitch';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../hooks/useRealtime';
import {
  AUDIT_CATEGORIES,
  auditLogsToCsv,
  filterAuditEntries,
  formatRelativeTime,
  mergeAndSortAuditEntries,
  metaForAuditAction,
} from '../lib/auditLog';
import { listAuditLogsForAdviser, subscribeAuditLogsForAdviser } from '../services/auditLogService';
import { friendlyError } from '../services/authService';
import { listAllTermsForTeams, subscribeAllTermsForTeams } from '../services/evaluationService';
import { listAdviserTeams, subscribeAdviserTeams } from '../services/teamService';
import { listTeamStudentsForTeams, subscribeTeamStudentsForTeams } from '../services/userService';

const POLL_INTERVAL_MS = 30_000;

function ActionIcon({ action }) {
  switch (action) {
    case 'evaluation_submitted':
      return <CheckCircle2 size={13} strokeWidth={2} aria-hidden="true" />;
    case 'evaluation_updated':
    case 'team_updated':
      return <FileEdit size={13} strokeWidth={2} aria-hidden="true" />;
    case 'evaluation_deleted':
    case 'team_deleted':
      return <Trash2 size={13} strokeWidth={2} aria-hidden="true" />;
    case 'team_created':
      return <FolderKanban size={13} strokeWidth={2} aria-hidden="true" />;
    case 'member_joined':
    case 'adviser_invite_added':
      return <UserPlus size={13} strokeWidth={2} aria-hidden="true" />;
    case 'member_removed':
    case 'adviser_invite_removed':
      return <UserMinus size={13} strokeWidth={2} aria-hidden="true" />;
    case 'profile_updated':
      return <UserCheck size={13} strokeWidth={2} aria-hidden="true" />;
    default:
      return <ShieldAlert size={13} strokeWidth={2} aria-hidden="true" />;
  }
}

export default function AuditLogPage() {
  const { profile } = useAuth();
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [teamFilter, setTeamFilter] = useState('all');
  const [termFilter, setTermFilter] = useState('All');
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastManualSync, setLastManualSync] = useState(null);
  const [printFallbackOpen, setPrintFallbackOpen] = useState(false);

  const printDialogRef = useRef(null);
  const refreshInFlightRef = useRef(false);

  const teams = useRealtime(
    (onData, onError) => subscribeAdviserTeams(profile.uid, onData, onError),
    [profile?.uid],
    [],
  );

  const teamList = teams.data ?? [];
  const teamCodesKey = teamList.map((t) => t.code).join(',');

  const auditLogs = useRealtime(
    (onData, onError) => subscribeAuditLogsForAdviser(profile.uid, onData, onError),
    [profile?.uid],
    [],
  );

  const allEvaluations = useRealtime(
    (onData, onError) =>
      teamList.length ? subscribeAllTermsForTeams(teamList.map((t) => t.code), onData, onError) : null,
    [teamCodesKey],
    {},
  );

  const membersByTeam = useRealtime(
    (onData, onError) =>
      teamList.length ? subscribeTeamStudentsForTeams(teamList.map((t) => t.code), onData, onError) : null,
    [teamCodesKey],
    {},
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
        const [freshLogs, freshEvals, freshMembers] = await Promise.all([
          listAuditLogsForAdviser(profile.uid, { fromServer: true }),
          freshCodes.length ? listAllTermsForTeams(freshCodes, { fromServer: true }) : Promise.resolve({}),
          freshCodes.length ? listTeamStudentsForTeams(freshCodes, { fromServer: true }) : Promise.resolve({}),
        ]);

        auditLogs.applyData(freshLogs);
        allEvaluations.applyData(freshEvals);
        membersByTeam.applyData(freshMembers);
        setLastManualSync(new Date());

        if (manual) {
          toast.show('Audit log refreshed from the database.', 'success');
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
      teams.applyData,
      auditLogs.applyData,
      allEvaluations.applyData,
      membersByTeam.applyData,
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

  useEffect(() => {
    const d = printDialogRef.current;
    if (!d) return;
    if (printFallbackOpen && !d.open) d.showModal();
    if (!printFallbackOpen && d.open) d.close();
  }, [printFallbackOpen]);

  const flatEvaluations = useMemo(
    () => Object.values(allEvaluations.data ?? {}).flat(),
    [allEvaluations.data],
  );

  const allEntries = useMemo(
    () =>
      mergeAndSortAuditEntries({
        logs: auditLogs.data ?? [],
        evaluations: flatEvaluations,
        teams: teamList,
        membersByTeam: membersByTeam.data ?? {},
        adviserName: profile.name,
      }),
    [auditLogs.data, flatEvaluations, teamList, membersByTeam.data, profile.name],
  );

  const filteredEntries = useMemo(
    () =>
      filterAuditEntries(allEntries, {
        query,
        category,
        teamId: teamFilter,
        term: termFilter === 'All' ? 'all' : termFilter,
      }),
    [allEntries, query, category, teamFilter, termFilter],
  );

  const teamNameMap = useMemo(
    () => new Map(teamList.map((t) => [t.code, t.name])),
    [teamList],
  );
  const teamNameOf = (code) => teamNameMap.get(code) ?? code ?? '—';

  const evaluationEventsCount = allEntries.filter((e) => e.category === 'evaluation').length;
  const teamRosterEventsCount = allEntries.filter(
    (e) => e.category === 'team' || e.category === 'member',
  ).length;

  const latestSync =
    lastManualSync ?? auditLogs.lastUpdated ?? allEvaluations.lastUpdated ?? teams.lastUpdated;

  const hasFilters = Boolean(query.trim()) || category !== 'all' || teamFilter !== 'all' || termFilter !== 'All';

  const resetFilters = () => {
    setQuery('');
    setCategory('all');
    setTeamFilter('all');
    setTermFilter('All');
  };

  const exportCsv = () => {
    if (!filteredEntries.length) return;
    const csv = auditLogsToCsv(filteredEntries, teamNameOf);
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `peerapireval_audit_log_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.show('Audit log CSV downloaded.', 'success');
  };

  const printAuditLog = () => {
    if (!filteredEntries.length) return;
    let printTriggered = false;
    const markTriggered = () => {
      printTriggered = true;
    };
    window.addEventListener('beforeprint', markTriggered, { once: true });
    flushSync(() => {});

    try {
      window.print();
    } catch {
      // Sandboxed preview frames may disallow window.print()
    }

    window.setTimeout(() => {
      window.removeEventListener('beforeprint', markTriggered);
      if (!printTriggered) {
        setPrintFallbackOpen(true);
      }
    }, 300);
  };

  const loading = teams.loading || auditLogs.loading;
  const loadError = teams.error || auditLogs.error || allEvaluations.error;

  return (
    <>
      <div className="page-head row between no-print">
        <div>
          <h1>Audit Log</h1>
          <p>
            Chronological history of evaluation submissions, updates, team changes, and access activity for full
            accountability.
          </p>
          {latestSync && (
            <div className="sync-meta small muted tabular-nums">
              Synced {latestSync.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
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
            title="Fetch latest audit records from the database"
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

          {filteredEntries.length > 0 && (
            <>
              <button className="btn secondary sm" type="button" onClick={printAuditLog}>
                <Printer size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Print</span>
              </button>
              <button className="btn sm" type="button" onClick={exportCsv}>
                <Download size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Export CSV</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="print-only card flat" style={{ marginBottom: '1rem' }}>
        <div className="row between" style={{ marginBottom: '0.35rem' }}>
          <div className="row" style={{ gap: '0.6rem' }}>
            <img src="/sorsu.png" alt="" width={32} height={32} style={{ borderRadius: '999px' }} />
            <div>
              <strong>PeerApirEval — System Audit Log</strong>
              <div className="small muted">SorSU CICT Bulan Campus · IT Capstone Accountability Report</div>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <strong className="small">{filteredEntries.length} event(s)</strong>
            <div className="small muted">Printed {new Date().toLocaleDateString()}</div>
          </div>
        </div>
        <div className="metric-strip">
          <span>
            Adviser: <strong>{profile.name}</strong>
          </span>
          <span>
            Category: <strong>{AUDIT_CATEGORIES.find((c) => c.id === category)?.label ?? 'All events'}</strong>
          </span>
          <span>
            Team: <strong>{teamFilter === 'all' ? 'All teams' : teamNameOf(teamFilter)}</strong>
          </span>
          <span>
            Period: <strong>{termFilter}</strong>
          </span>
        </div>
      </div>

      {loadError && (
        <ErrorNotice
          message={loadError}
          onRetry={() => {
            teams.reload();
            auditLogs.reload();
            allEvaluations.reload();
          }}
        />
      )}

      <div className="metric-strip card-enter" style={{ marginBottom: '1.1rem' }}>
        <span>
          Total events: <strong className="tabular-nums">{allEntries.length}</strong>
        </span>
        <span>
          Evaluation activity: <strong className="tabular-nums">{evaluationEventsCount}</strong>
        </span>
        <span>
          Team &amp; roster changes: <strong className="tabular-nums">{teamRosterEventsCount}</strong>
        </span>
        <span>
          Showing: <strong className="tabular-nums">{filteredEntries.length}</strong>
        </span>
      </div>

      <div className="card flat audit-filters-grid no-print card-enter" style={{ marginBottom: '1.25rem' }}>
        <div className="field" style={{ margin: 0, minWidth: 0 }}>
          <label htmlFor="audit-search">Search history</label>
          <div className="search-box" style={{ maxWidth: '100%' }}>
            <Search size={15} strokeWidth={1.75} aria-hidden="true" />
            <input
              id="audit-search"
              type="search"
              aria-label="Search audit log by user, teammate, team, or change description"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search user, teammate, team, or action…"
            />
          </div>
        </div>

        <div className="field" style={{ margin: 0, minWidth: 0 }}>
          <label htmlFor="audit-category">Category</label>
          <select id="audit-category" value={category} onChange={(e) => setCategory(e.target.value)}>
            {AUDIT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field" style={{ margin: 0, minWidth: 0 }}>
          <label htmlFor="audit-team">Team</label>
          <select id="audit-team" value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)}>
            <option value="all">All teams ({teamList.length})</option>
            {teamList.map((t) => (
              <option key={t.code} value={t.code}>
                {t.name} ({t.code})
              </option>
            ))}
          </select>
        </div>

        <div className="filters-term">
          <span className="label">Period</span>
          <TermSwitch
            value={termFilter}
            onChange={setTermFilter}
            options={['All', 'Midterm', 'Final']}
            label="Filter audit log by evaluation period"
          />
        </div>
      </div>

      {loading ? (
        <Spinner label="Loading chronological audit log…" />
      ) : filteredEntries.length === 0 ? (
        <div className="grid">
          <EmptyState icon={<History size={22} strokeWidth={1.75} />}>
            <p style={{ marginBottom: hasFilters ? '0.85rem' : 0 }}>
              {hasFilters
                ? 'No audit events match your current filters.'
                : 'No system changes or evaluation submissions have been recorded yet.'}
            </p>
            {hasFilters && (
              <button className="btn secondary sm" type="button" onClick={resetFilters}>
                Clear all filters
              </button>
            )}
          </EmptyState>
        </div>
      ) : (
        <>
          <p className="mobile-table-hint small muted no-print">
            Swipe horizontally across the table to inspect timestamps, actors, and change details.
          </p>
          <div className="table-wrap card-enter">
            <table>
              <caption className="sr-only">Chronological system audit log</caption>
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Event</th>
                  <th scope="col">Actor</th>
                  <th scope="col">Team &amp; Period</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.map((entry) => {
                  const meta = metaForAuditAction(entry.action);
                  const dateObj = entry.createdAt instanceof Date ? entry.createdAt : null;
                  return (
                    <tr key={entry.id}>
                      <td>
                        {dateObj ? (
                          <div>
                            <div className="mono small" style={{ fontWeight: 600 }}>
                              {dateObj.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}{' '}
                              {dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                            </div>
                            <div className="muted small tabular-nums">{formatRelativeTime(dateObj)}</div>
                          </div>
                        ) : (
                          <span className="muted small">Pending timestamp</span>
                        )}
                      </td>
                      <td>
                        <Badge tone={meta.tone}>
                          <ActionIcon action={entry.action} />
                          <span>{meta.label}</span>
                        </Badge>
                      </td>
                      <td>
                        <div>
                          <strong>{entry.actorName}</strong>
                          <div className="muted small" style={{ textTransform: 'capitalize' }}>
                            {entry.actorRole}
                          </div>
                        </div>
                      </td>
                      <td>
                        {entry.teamId ? (
                          <div>
                            <div style={{ fontWeight: 600 }}>{teamNameOf(entry.teamId)}</div>
                            <div className="muted small mono">
                              {entry.teamId}
                              {entry.term ? ` · ${entry.term}` : ''}
                            </div>
                          </div>
                        ) : (
                          <span className="muted small">Account / Access</span>
                        )}
                      </td>
                      <td className="audit-details-cell">{entry.details}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <dialog
        ref={printDialogRef}
        aria-labelledby="audit-print-dlg-title"
        style={{ maxWidth: 'min(720px, 94vw)' }}
        onCancel={(e) => {
          e.preventDefault();
          setPrintFallbackOpen(false);
        }}
      >
        <div className="dialog-body">
          <div className="row between" style={{ marginBottom: '0.75rem' }}>
            <div>
              <h2 id="audit-print-dlg-title" style={{ margin: 0 }}>
                Print Audit Log
              </h2>
              <p className="muted small" style={{ margin: '0.2rem 0 0' }}>
                {filteredEntries.length} chronological record(s)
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
            Browser print dialogs are restricted inside embedded preview frames. Download the CSV audit trail below or
            open the app in a standalone tab to print directly with <kbd>Ctrl+P</kbd> / <kbd>Cmd+P</kbd>.
          </p>

          <div className="dialog-actions">
            <button type="button" className="btn ghost" onClick={() => setPrintFallbackOpen(false)}>
              Close
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                exportCsv();
                setPrintFallbackOpen(false);
              }}
            >
              <Download size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
