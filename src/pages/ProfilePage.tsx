import { useEffect, useState } from 'react';
import { UserCheck } from 'lucide-react';
import FormField from '../components/FormField';
import NotificationSettingsCard from '../components/NotificationSettingsCard';
import ProfilePhotoPicker from '../components/ProfilePhotoPicker';
import StudentGradeHistorySection from '../components/StudentGradeHistorySection';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { MAX_NAME, PROJECT_ROLES } from '../lib/peer';
import { hasErrors, validateProfile } from '../lib/validation';
import { friendlyError } from '../services/authService';
import { updateProfile } from '../services/userService';

export default function ProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();

  const [name, setName] = useState(profile.name);
  const [role, setRole] = useState(profile.projectRole);
  const [photoUrl, setPhotoUrl] = useState(profile.photoUrl ?? null);
  const [errors, setErrors] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(profile.name);
    setRole(profile.projectRole);
    setPhotoUrl(profile.photoUrl ?? null);
  }, [profile?.name, profile?.projectRole, profile?.photoUrl]);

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

  return (
    <>
      <div className="page-head">
        <h1>My Profile</h1>
        <p>Manage your student profile details and monitor your previous semester grade trends.</p>
      </div>

      <section className="card" aria-labelledby="student-profile-heading">
        <h2 id="student-profile-heading" className="row" style={{ gap: '0.45rem' }}>
          <UserCheck size={18} strokeWidth={1.75} className="muted" aria-hidden="true" />
          <span>Account &amp; team role</span>
        </h2>

        <form onSubmit={save} noValidate>
          <ProfilePhotoPicker name={name} photoUrl={photoUrl} onChange={setPhotoUrl} disabled={saving} />

          <div className="grade-form-grid">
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

            <FormField label="Project role">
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
          </div>

          <button className="btn" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save profile'}
          </button>
        </form>
      </section>

      <NotificationSettingsCard />

      <StudentGradeHistorySection />
    </>
  );
}
