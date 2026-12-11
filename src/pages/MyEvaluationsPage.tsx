import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, FilePenLine, Search, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import ErrorNotice from '../components/ErrorNotice';
import EvaluationCard from '../components/EvaluationCard';
import Spinner from '../components/Spinner';
import TermSwitch from '../components/TermSwitch';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../hooks/useRealtime';
import { friendlyError } from '../services/authService';
import { deleteEvaluation, subscribeWrittenBy } from '../services/evaluationService';
import { subscribeTeamStudents } from '../services/userService';

export default function MyEvaluationsPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const evals = useRealtime(
    (onData, onError) => subscribeWrittenBy(profile.uid, onData, onError),
    [profile?.uid],
    [],
  );

  const teamMembers = useRealtime(
    (onData, onError) => (profile?.teamId ? subscribeTeamStudents(profile.teamId, onData, onError) : null),
    [profile?.teamId],
    [],
  );

  const names = new Map<string, string>((teamMembers.data ?? []).map((u) => [u.uid, u.name]));
  const photos = new Map<string, string | null>((teamMembers.data ?? []).map((u) => [u.uid, u.photoUrl ?? null]));
  const nameOf = (id) => names.get(id) ?? 'Former member';
  const photoOf = (id) => photos.get(id) ?? null;

  const normalizedQuery = query.trim().toLowerCase();
  const shown = (evals.data ?? []).filter((e) => {
    if (filter !== 'All' && e.term !== filter) return false;
    if (normalizedQuery && !nameOf(e.evaluateeId).toLowerCase().includes(normalizedQuery)) return false;
    return true;
  });

  const remove = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteEvaluation(toDelete.id, {
        actorId: profile.uid,
        actorName: profile.name,
        actorRole: 'student',
        teamId: toDelete.teamId,
        term: toDelete.term,
        evaluateeName: nameOf(toDelete.evaluateeId),
      });
      toast.show('Evaluation deleted.', 'success');
      setToDelete(null);
    } catch (err) {
      toast.show(friendlyError(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="page-head row between">
        <div>
          <h1>My Evaluations</h1>
          <p>
            These are the evaluations <strong>you</strong> submitted. Evaluations written about you are never visible
            here.
          </p>
        </div>
        <div className="row">
          <div className="search-box">
            <Search size={15} strokeWidth={1.75} aria-hidden="true" />
            <input
              type="search"
              aria-label="Filter by teammate name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search teammate…"
            />
          </div>
          <TermSwitch
            value={filter}
            onChange={setFilter}
            options={['All', 'Midterm', 'Final']}
            label="Filter by period"
          />
        </div>
      </div>

      {evals.error && <ErrorNotice message={evals.error} onRetry={evals.reload} />}

      {evals.loading ? (
        <Spinner label="Loading your submitted evaluations…" />
      ) : (
        <div className="grid cols-2 stagger-grid">
          {shown.length === 0 ? (
            <EmptyState icon={<ClipboardList size={22} strokeWidth={1.75} />}>
              <p style={{ marginBottom: '0.85rem' }}>
                {evals.data?.length
                  ? 'No evaluations match your current filter.'
                  : 'You have not submitted any evaluations yet.'}
              </p>
              <Link className="btn sm" to="/dashboard">
                Evaluate a teammate
              </Link>
            </EmptyState>
          ) : (
            shown.map((e) => (
              <EvaluationCard
                key={e.id}
                evaluation={e}
                title={nameOf(e.evaluateeId)}
                avatarPhotoUrl={photoOf(e.evaluateeId)}
                subtitle={`${e.term}${e.updatedAt ? ` · Updated ${e.updatedAt.toLocaleDateString()}` : ''}`}
                actions={
                  <>
                    <Link className="btn secondary sm" to={`/evaluate/${e.evaluateeId}?term=${e.term}`}>
                      <FilePenLine size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Edit</span>
                    </Link>
                    <button className="btn danger secondary sm" type="button" onClick={() => setToDelete(e)}>
                      <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </>
                }
              />
            ))
          )}
        </div>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        busy={deleting}
        danger
        title="Delete this evaluation?"
        message={`Your evaluation of ${toDelete ? nameOf(toDelete.evaluateeId) : ''} will be permanently removed. You can submit a new one later.`}
        confirmText="Delete"
        onConfirm={remove}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
