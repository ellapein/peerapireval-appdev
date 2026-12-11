import { useEffect, useState } from 'react';
import { Copy, UserCheck, Users } from 'lucide-react';
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import ErrorNotice from '../components/ErrorNotice';
import FormField from '../components/FormField';
import NotificationSettingsCard from '../components/NotificationSettingsCard';
import ProfilePhotoPicker from '../components/ProfilePhotoPicker';
import Spinner from '../components/Spinner';
import StudentGradeHistorySection from '../components/StudentGradeHistorySection';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../hooks/useRealtime';
import { MAX_NAME, PROJECT_ROLES } from '../lib/peer';
import { hasErrors, validateProfile } from '../lib/validation';
import { friendlyError } from '../services/authService';
import { getTeam, subscribeTeam } from '../services/teamService';
import { joinTeam, subscribeTeamStudents, updateProfile } from '../services/userService';

export default function TeamPage() {
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();

  const [name, setName] = useState(profile.name);
  const [role, setRole] = useState(profile.projectRole);
  const [photoUrl, setPhotoUrl] = useState(profile.photoUrl ?? null);
  const [errors, setErrors] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);

  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    setName(profile.name);
    setRole(profile.projectRole);
    setPhotoUrl(profile.photoUrl ?? null);
  }, [profile?.name, profile?.projectRole, profile?.photoUrl]);

  const teamId = profile.teamId;

  const team = useRealtime(
    (onData, onError) => (teamId ? subscribeTeam(teamId, onData, onError) : null),
    [teamId],
    null,
  );

  const members = useRealtime(
    (onData, onError) => (teamId ? subscribeTeamStudents(teamId, onData, onError) : null),
    [teamId],
    [],
  );

  const copyTeamCode = async () => {
    if (!team.data) return;
    try {
      await navigator.clipboard.writeText(team.data.code);
      toast.show(`Copied team code ${team.data.code}.`, 'success');
    } catch {
      toast.show(`Team code: ${team.data.code}`, 'info');
    }
  };

  const join = async (e) => {
    e.preventDefault();
    setJoinError('');
    const normalized = joinCode.trim().toUpperCase();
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
      await joinTeam(profile.uid, normalized, profile.name);
      await refreshProfile();
      toast.show(`You joined ${found.name}.`, 'success');
    } catch (err) {
      setJoinError(friendlyError(err));
    } finally {
      setJoining(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    const v = validateProfile(name);
    setErrors(v);
    if (hasErrors(v)) return;
    setSaving(true);
    try {
      await updateProfile(profile.uid, { name, projectRole: role, photoUrl, teamId: profile.teamId });
      await refreshProfile();
      toast.show('Profile updated and synced.', 'success');
    } catch (err) {
      toast.show(friendlyError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const loadError = team.error || members.error;
  const loading = team.loading || members.loading;

  return (
    <>
      <div className="page-head">
        <h1>My Team</h1>
        <p>View your capstone team roster and keep your own profile information up to date.</p>
      </div>

      <div className="grid cols-2" style={{ alignItems: 'start' }}>
        <section className="card" aria-labelledby="team-title">
          <h2 id="team-title" className="row" style={{ gap: '0.45rem' }}>
            <Users size={18} strokeWidth={1.75} className="muted" aria-hidden="true" />
            <span>Team details</span>
          </h2>
          {loadError && (
            <ErrorNotice
              message={loadError}
              onRetry={() => {
                team.reload();
                members.reload();
              }}
            />
          )}

          {!teamId ? (
            <div>
              <p className="muted">You are not assigned to a team yet. Enter a team code to join:</p>
              <form onSubmit={join} className="row" noValidate>
                <input
                  aria-label="Team code"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="e.g. CAP-ALPHA"
                  maxLength={20}
                  style={{ flex: '1 1 180px', maxWidth: 220 }}
                />
                <button className="btn sm" type="submit" disabled={joining}>
                  {joining ? 'Joining…' : 'Join team'}
                </button>
              </form>
              {joinError && (
                <div className="error-msg" role="alert">
                  {joinError}
                </div>
              )}
            </div>
          ) : loading ? (
            <Spinner label="Loading team details…" />
          ) : !team.data ? (
            <p className="muted">Team record could not be loaded.</p>
          ) : (
            <>
              <div className="row between" style={{ marginBottom: '0.35rem' }}>
                <strong style={{ fontSize: '1.1rem' }}>{team.data.name}</strong>
                <button type="button" className="btn secondary sm" onClick={copyTeamCode}>
                  <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span className="mono">{team.data.code}</span>
                </button>
              </div>
              <p className="muted" style={{ marginBottom: 0 }}>
                {team.data.project}
              </p>

              <h3 style={{ marginTop: '1.25rem', marginBottom: '0.75rem' }}>
                Members ({(members.data ?? []).length})
              </h3>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.75rem' }}>
                {(members.data ?? []).map((m) => (
                  <li className="row" key={m.uid} style={{ flexWrap: 'nowrap' }}>
                    <Avatar name={m.name} photoUrl={m.photoUrl} />
                    <div>
                      <div className="row" style={{ gap: '0.45rem' }}>
                        <strong>{m.name}</strong>
                        {m.uid === profile.uid && <Badge tone="info">You</Badge>}
                      </div>
                      <span className="muted small">
                        {m.projectRole}
                        {m.studentId ? ` · ${m.studentId}` : ''}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="card" aria-labelledby="profile-title">
          <h2 id="profile-title" className="row" style={{ gap: '0.45rem' }}>
            <UserCheck size={18} strokeWidth={1.75} className="muted" aria-hidden="true" />
            <span>My profile</span>
          </h2>
          <form onSubmit={save} noValidate>
            <ProfilePhotoPicker
              name={name}
              photoUrl={photoUrl}
              onChange={setPhotoUrl}
              disabled={saving}
            />
            <FormField label="Full name" error={errors.name}>
              {(p) => (
                <input
                  {...p}
                  type="text"
                  maxLength={MAX_NAME}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              )}
            </FormField>

            <FormField label="My role in the project">
              {(p) => (
                <select {...p} value={role} onChange={(e) => setRole(e.target.value)}>
                  {PROJECT_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              )}
            </FormField>

            <FormField label="Student ID">
              {(p) => <input {...p} type="text" value={profile.studentId ?? '—'} disabled />}
            </FormField>

            <FormField label="Email">
              {(p) => <input {...p} type="email" value={profile.email} disabled />}
            </FormField>

            <button className="btn" type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save profile'}
            </button>
          </form>
        </section>
      </div>

      <NotificationSettingsCard />

      <StudentGradeHistorySection />
    </>
  );
}
