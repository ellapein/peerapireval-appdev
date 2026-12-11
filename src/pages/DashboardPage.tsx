import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, Copy, ShieldCheck, Users } from 'lucide-react';
import Badge from '../components/Badge';
import DeadlineCountdown from '../components/DeadlineCountdown';
import EmptyState from '../components/EmptyState';
import ErrorNotice from '../components/ErrorNotice';
import ProgressBar from '../components/ProgressBar';
import Spinner from '../components/Spinner';
import TeammateCard from '../components/TeammateCard';
import TermSwitch from '../components/TermSwitch';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../hooks/useRealtime';
import { getDeadlineForTerm } from '../lib/deadline';
import { asTerm } from '../lib/peer';
import { friendlyError } from '../services/authService';
import { subscribeWrittenBy } from '../services/evaluationService';
import { getTeam, subscribeTeam } from '../services/teamService';
import { joinTeam, subscribeTeamStudents } from '../services/userService';

export default function DashboardPage() {
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const term = asTerm(params.get('term'));

  const [code, setCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);

  const teamId = profile?.teamId ?? null;

  const team = useRealtime(
    (onData, onError) => (teamId ? subscribeTeam(teamId, onData, onError) : null),
    [teamId],
    null,
  );

  const mates = useRealtime(
    (onData, onError) =>
      teamId
        ? subscribeTeamStudents(
            teamId,
            (students) => onData(students.filter((m) => m.uid !== profile.uid)),
            onError,
          )
        : null,
    [teamId, profile?.uid],
    [],
  );

  const mine = useRealtime(
    (onData, onError) => subscribeWrittenBy(profile.uid, onData, onError),
    [profile?.uid],
    [],
  );

  const loading = team.loading || mates.loading || mine.loading;
  const error = team.error || mates.error || mine.error;
  const reload = () => {
    team.reload();
    mates.reload();
    mine.reload();
  };

  const written = new Map((mine.data ?? []).filter((e) => e.term === term).map((e) => [e.evaluateeId, e]));
  const list = mates.data ?? [];
  const done = list.filter((m) => written.has(m.uid)).length;
  const remaining = Math.max(list.length - done, 0);
  const percent = list.length ? Math.round((done / list.length) * 100) : 0;
  const activeDeadline = getDeadlineForTerm(team.data, term);

  const changeTerm = (t) => setParams({ term: t });

  const copyTeamCode = async () => {
    if (!teamId) return;
    try {
      await navigator.clipboard.writeText(teamId);
      toast.show(`Copied team code ${teamId}.`, 'success');
    } catch {
      toast.show(`Team code: ${teamId}`, 'info');
    }
  };

  const join = async (e) => {
    e.preventDefault();
    setJoinError('');
    const normalized = code.trim().toUpperCase();
    if (!normalized) {
      setJoinError('Please enter a team code.');
      return;
    }
    setJoining(true);
    try {
      const found = await getTeam(normalized);
      if (!found) {
        setJoinError('We could not find a team with that code.');
        return;
      }
      await joinTeam(profile.uid, normalized);
      await refreshProfile();
      toast.show(`You joined ${found.name}.`, 'success');
    } catch (err) {
      setJoinError(friendlyError(err));
    } finally {
      setJoining(false);
    }
  };

  return (
    <>
      <div className="page-head row between">
        <div>
          <h1>Hello, {profile.name.split(' ')[0]}</h1>
          <p>{team.data ? `${team.data.name} · ${team.data.project}` : 'You are not assigned to a team yet.'}</p>
        </div>
        <div className="row">
          {teamId && (
            <button type="button" className="btn secondary sm" onClick={copyTeamCode} title="Copy team code">
              <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
              <span className="mono">{teamId}</span>
            </button>
          )}
          <TermSwitch value={term} onChange={changeTerm} />
        </div>
      </div>

      <div className="notice" style={{ marginBottom: '1.25rem' }}>
        <ShieldCheck className="ico" size={18} strokeWidth={1.75} aria-hidden="true" />
        <p>
          <strong>Your evaluations are private.</strong> You cannot see what your teammates wrote about you, and they
          cannot see what you wrote about them. Only your capstone adviser can view the results.
        </p>
      </div>

      {error && <ErrorNotice message={error} onRetry={reload} />}

      {!teamId ? (
        <section className="card card-enter" aria-labelledby="join-title">
          <h2 id="join-title">Join your team</h2>
          <p className="muted">Enter the team code provided by your capstone adviser or team leader.</p>
          <form onSubmit={join} className="row" noValidate>
            <input
              aria-label="Team code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. CAP-ALPHA"
              maxLength={20}
              style={{ flex: '1 1 200px', maxWidth: 260 }}
            />
            <button className="btn" type="submit" disabled={joining}>
              {joining ? 'Joining…' : 'Join team'}
            </button>
          </form>
          {joinError && (
            <div className="error-msg" role="alert">
              {joinError}
            </div>
          )}
        </section>
      ) : loading ? (
        <Spinner label="Loading your team and evaluation progress…" />
      ) : (
        <>
          <section className="card card-enter" aria-labelledby="progress-title" style={{ marginBottom: '1.5rem' }}>
            <div className="row between" style={{ marginBottom: '0.35rem' }}>
              <h2 id="progress-title" style={{ margin: 0 }}>
                Your progress
              </h2>
              <Badge tone={list.length && done === list.length ? 'done' : 'todo'}>
                {list.length && done === list.length ? (
                  <>
                    <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>All completed</span>
                  </>
                ) : (
                  <>
                    <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span className="tabular-nums">
                      {done} of {list.length} done
                    </span>
                  </>
                )}
              </Badge>
            </div>
            <p className="muted" style={{ margin: '0.25rem 0 0.75rem' }}>
              {!list.length
                ? 'You have no teammates to evaluate yet.'
                : done === list.length
                  ? `You have evaluated every teammate for the ${term} period. You can still update any submission.`
                  : `Evaluate each teammate for the ${term} period. ${list.length - done} remaining.`}
            </p>
            <ProgressBar percent={percent} labelledBy="progress-title" />
            {!activeDeadline && (
              <DeadlineCountdown
                deadline={null}
                term={term}
                remainingCount={remaining}
                totalCount={list.length}
              />
            )}
          </section>

          {activeDeadline && (
            <DeadlineCountdown
              deadline={activeDeadline}
              term={term}
              remainingCount={remaining}
              totalCount={list.length}
            />
          )}

          <div className="row between" style={{ marginBottom: '0.85rem' }}>
            <h2 style={{ margin: 0 }}>Your teammates</h2>
            <span className="muted small tabular-nums">
              {list.length} teammate{list.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="grid cols-3 stagger-grid">
            {list.length === 0 ? (
              <EmptyState icon={<Users size={22} strokeWidth={1.75} />}>
                You are the only member so far. Share the team code <strong className="mono">{teamId}</strong> with your
                teammates.
              </EmptyState>
            ) : (
              list.map((m) => <TeammateCard key={m.uid} mate={m} evaluation={written.get(m.uid)} term={term} />)
            )}
          </div>
        </>
      )}
    </>
  );
}
