import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, FilePenLine, FolderKanban, Plus, Search, Trash2, UserMinus, UserPlus } from 'lucide-react';
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import ErrorNotice from '../components/ErrorNotice';
import FormField from '../components/FormField';
import ProfilePhotoPicker from '../components/ProfilePhotoPicker';
import Spinner from '../components/Spinner';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../hooks/useRealtime';
import { formatDeadlineLabel } from '../lib/deadline';
import { MAX_NAME } from '../lib/peer';
import { EMAIL_REGEX, hasErrors, validateProfile } from '../lib/validation';
import { friendlyError } from '../services/authService';
import { deleteTeamCascade, removeMember, subscribeAdviserTeams } from '../services/teamService';
import {
  addAdviserInvite,
  removeAdviserInvite,
  subscribeAdviserInvites,
  subscribeTeamStudents,
  updateAdviserName,
} from '../services/userService';

function TeamCard({
  team,
  onCopyCode,
  onDeleteTeam,
  onRemoveMember,
}) {
  const members = useRealtime(
    (onData, onError) => subscribeTeamStudents(team.code, onData, onError),
    [team.code],
    [],
  );
  const memberList = members.data ?? [];

  return (
    <article className="card stack">
      <div className="row between">
        <h2 style={{ margin: 0 }}>{team.name}</h2>
        <Badge tone="info">
          <span className="tabular-nums">
            {memberList.length} member{memberList.length === 1 ? '' : 's'}
          </span>
        </Badge>
      </div>

      <p className="muted" style={{ margin: 0 }}>
        {team.project}
      </p>

      <div className="row between">
        <span className="small muted">Team code</span>
        <button type="button" className="btn secondary sm" onClick={() => onCopyCode(team.code)}>
          <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
          <span className="mono">{team.code}</span>
        </button>
      </div>

      {(team.midtermDeadline || team.finalDeadline) && (
        <div className="metric-strip">
          {team.midtermDeadline && (
            <span>
              Midterm due: <strong>{formatDeadlineLabel(team.midtermDeadline)}</strong>
            </span>
          )}
          {team.finalDeadline && (
            <span>
              Final due: <strong>{formatDeadlineLabel(team.finalDeadline)}</strong>
            </span>
          )}
        </div>
      )}

      {members.error && <ErrorNotice message={members.error} onRetry={members.reload} />}

      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.55rem' }}>
        {members.loading ? (
          <li className="muted small">Loading members…</li>
        ) : memberList.length === 0 ? (
          <li className="muted small">No students have joined yet.</li>
        ) : (
          memberList.map((m) => (
            <li className="row between" style={{ flexWrap: 'wrap', gap: '0.5rem' }} key={m.uid}>
              <span className="row" style={{ flexWrap: 'nowrap', minWidth: 0, flex: '1 1 180px' }}>
                <Avatar name={m.name} photoUrl={m.photoUrl} size="sm" />
                <span style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.name}</strong>
                  <span className="muted small">
                    {m.projectRole}
                    {m.studentId ? ` · ${m.studentId}` : ''}
                  </span>
                </span>
              </span>
              <button
                className="btn danger secondary sm"
                type="button"
                aria-label={`Remove ${m.name} from team`}
                onClick={() => onRemoveMember(team, m)}
              >
                <UserMinus size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Remove</span>
              </button>
            </li>
          ))
        )}
      </ul>

      <div className="row" style={{ marginTop: 'auto', paddingTop: '0.25rem' }}>
        <Link className="btn secondary sm" to={`/adviser/teams/${team.code}/edit`}>
          <FilePenLine size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Edit</span>
        </Link>
        <button className="btn danger secondary sm" type="button" onClick={() => onDeleteTeam(team)}>
          <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Delete</span>
        </button>
      </div>
    </article>
  );
}

export default function AdviserTeamsPage() {
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);

  const [adviserName, setAdviserName] = useState(profile.name);
  const [adviserPhoto, setAdviserPhoto] = useState(profile.photoUrl ?? null);
  const [nameErrors, setNameErrors] = useState<Record<string, any>>({});
  const [savingName, setSavingName] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    setAdviserName(profile.name);
    setAdviserPhoto(profile.photoUrl ?? null);
  }, [profile?.name, profile?.photoUrl]);

  const teams = useRealtime(
    (onData, onError) => subscribeAdviserTeams(profile.uid, onData, onError),
    [profile?.uid],
    [],
  );

  const invites = useRealtime(
    (onData, onError) => subscribeAdviserInvites(onData, onError),
    [profile?.uid],
    [],
  );

  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.show(`Copied team code ${code}.`, 'success');
    } catch {
      toast.show(`Team code: ${code}`, 'info');
    }
  };

  const confirm = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      if (pending.kind === 'team') {
        await deleteTeamCascade(pending.team.code, {
          uid: profile.uid,
          name: profile.name,
          teamName: pending.team.name,
        });
        toast.show('Team deleted.', 'success');
      } else if (pending.kind === 'member') {
        await removeMember(pending.team.code, pending.member.uid, {
          uid: profile.uid,
          name: profile.name,
          memberName: pending.member.name,
        });
        toast.show('Member removed.', 'success');
      } else {
        await removeAdviserInvite(pending.email, { uid: profile.uid, name: profile.name });
        toast.show('Adviser invite removed.', 'success');
      }
      setPending(null);
    } catch (err) {
      toast.show(friendlyError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveAdviserProfile = async (e) => {
    e.preventDefault();
    const v = validateProfile(adviserName);
    setNameErrors(v);
    if (hasErrors(v)) return;
    setSavingName(true);
    try {
      await updateAdviserName(profile.uid, adviserName, adviserPhoto);
      await refreshProfile();
      toast.show('Adviser profile updated and synced.', 'success');
    } catch (err) {
      toast.show(friendlyError(err), 'error');
    } finally {
      setSavingName(false);
    }
  };

  const createInvite = async (e) => {
    e.preventDefault();
    setInviteError('');
    const normalized = inviteEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalized)) {
      setInviteError('Please enter a valid faculty email address.');
      return;
    }
    setInviting(true);
    try {
      await addAdviserInvite(normalized, profile.uid, profile.name);
      setInviteEmail('');
      toast.show(`Approved ${normalized} for adviser registration.`, 'success');
    } catch (err) {
      setInviteError(friendlyError(err));
    } finally {
      setInviting(false);
    }
  };

  const q = search.trim().toLowerCase();
  const filteredTeams = (teams.data ?? []).filter(
    (t) =>
      !q ||
      t.name.toLowerCase().includes(q) ||
      t.project.toLowerCase().includes(q) ||
      t.code.toLowerCase().includes(q),
  );

  return (
    <>
      <div className="page-head row between">
        <div>
          <h1>Manage Teams</h1>
          <p>Create capstone teams, copy team codes for students, and manage team rosters in real time.</p>
        </div>
        <div className="row">
          <div className="search-box">
            <Search size={15} strokeWidth={1.75} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search teams"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search teams…"
            />
          </div>
          <Link className="btn" to="/adviser/teams/new">
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>New team</span>
          </Link>
        </div>
      </div>

      {teams.error && <ErrorNotice message={teams.error} onRetry={teams.reload} />}

      {teams.loading ? (
        <Spinner label="Loading your teams…" />
      ) : (
        <div className="grid cols-2 stagger-grid">
          {filteredTeams.length === 0 && (
            <EmptyState icon={<FolderKanban size={22} strokeWidth={1.75} />}>
              {teams.data?.length
                ? 'No teams match your search.'
                : 'No teams yet. Click "New team" to create your first capstone team.'}
            </EmptyState>
          )}
          {filteredTeams.map((team) => (
            <TeamCard
              key={team.code}
              team={team}
              onCopyCode={copyCode}
              onDeleteTeam={(t) => setPending({ kind: 'team', team: t })}
              onRemoveMember={(t, m) => setPending({ kind: 'member', team: t, member: m })}
            />
          ))}
        </div>
      )}

      <div className="grid cols-2 stagger-grid" style={{ marginTop: '2rem', alignItems: 'start' }}>
        <section className="card" aria-labelledby="adviser-profile-title">
          <h2 id="adviser-profile-title">Adviser profile</h2>
          <form onSubmit={saveAdviserProfile} noValidate>
            <ProfilePhotoPicker
              name={adviserName}
              photoUrl={adviserPhoto}
              onChange={setAdviserPhoto}
              disabled={savingName}
            />
            <FormField label="Full name" error={nameErrors.name}>
              {(p) => (
                <input
                  {...p}
                  type="text"
                  maxLength={MAX_NAME}
                  value={adviserName}
                  onChange={(e) => setAdviserName(e.target.value)}
                />
              )}
            </FormField>
            <FormField label="Email">
              {(p) => <input {...p} type="email" value={profile.email} disabled />}
            </FormField>
            <button className="btn sm" type="submit" disabled={savingName}>
              {savingName ? 'Saving…' : 'Save profile'}
            </button>
          </form>
        </section>

        <section className="card" aria-labelledby="adviser-invites-title">
          <h2 id="adviser-invites-title">Approved adviser emails</h2>
          <p className="muted small">
            Faculty emails listed here can register for an Adviser account in PeerApirEval.
          </p>
          <form onSubmit={createInvite} className="row" style={{ marginBottom: '0.75rem' }} noValidate>
            <input
              type="email"
              aria-label="Faculty email to approve"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="colleague@sorsu.edu.ph"
              style={{ flex: '1 1 180px', minWidth: 0 }}
            />
            <button className="btn sm" type="submit" disabled={inviting}>
              <UserPlus size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{inviting ? 'Adding…' : 'Approve'}</span>
            </button>
          </form>
          {inviteError && (
            <div className="error-msg" role="alert" style={{ marginBottom: '0.75rem' }}>
              {inviteError}
            </div>
          )}

          {invites.error && <ErrorNotice message={invites.error} onRetry={invites.reload} />}
          {invites.loading ? (
            <p className="muted small">Loading invite list…</p>
          ) : (invites.data ?? []).length === 0 ? (
            <p className="muted small" style={{ marginBottom: 0 }}>
              No additional adviser emails approved yet.
            </p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.5rem' }}>
              {(invites.data ?? []).map((inv) => (
                <li className="row between" key={inv.email} style={{ padding: '0.35rem 0', borderBottom: '1px solid var(--border)' }}>
                  <span className="small">{inv.email}</span>
                  <button
                    type="button"
                    className="btn danger secondary sm"
                    aria-label={`Revoke adviser approval for ${inv.email}`}
                    onClick={() => setPending({ kind: 'invite', email: inv.email })}
                  >
                    Revoke
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={pending !== null}
        busy={busy}
        danger
        title={
          pending?.kind === 'team'
            ? `Delete ${pending.team.name}?`
            : pending?.kind === 'member'
              ? `Remove ${pending.member.name}?`
              : `Revoke invite for ${pending?.email ?? ''}?`
        }
        message={
          pending?.kind === 'team'
            ? 'This removes the team and ALL of its evaluations. Students will be unassigned. This cannot be undone.'
            : pending?.kind === 'member'
              ? 'They will be removed from the team and all evaluations they gave or received will be deleted.'
              : 'This email will no longer be allowed to create a new adviser account.'
        }
        confirmText={
          pending?.kind === 'team' ? 'Delete team' : pending?.kind === 'member' ? 'Remove' : 'Revoke'
        }
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </>
  );
}
