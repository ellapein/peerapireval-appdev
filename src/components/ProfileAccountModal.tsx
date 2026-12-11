import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MAX_NAME, PROJECT_ROLES } from '../lib/peer';
import { hasErrors, validateProfile } from '../lib/validation';
import { friendlyError } from '../services/authService';
import { updateAccountProfile } from '../services/userService';
import FormField from './FormField';
import NotificationSettingsCard from './NotificationSettingsCard';
import ProfilePhotoPicker from './ProfilePhotoPicker';
import { useToast } from './Toast';

export default function ProfileAccountModal({ open, onClose }) {
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();
  const dialogRef = useRef(null);

  const [name, setName] = useState(profile?.name ?? '');
  const [projectRole, setProjectRole] = useState(profile?.projectRole ?? 'Member');
  const [photoUrl, setPhotoUrl] = useState(profile?.photoUrl ?? null);
  const [errors, setErrors] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !profile) return;
    setName(profile.name);
    setProjectRole(profile.projectRole);
    setPhotoUrl(profile.photoUrl ?? null);
    setErrors({});
  }, [open, profile]);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  if (!profile) return null;

  const submit = async (e) => {
    e.preventDefault();
    const v = validateProfile(name);
    setErrors(v);
    if (hasErrors(v)) return;

    setSaving(true);
    try {
      await updateAccountProfile(profile.uid, profile.role, {
        name,
        projectRole: profile.role === 'student' ? projectRole : undefined,
        photoUrl,
        teamId: profile.teamId,
      });
      await refreshProfile();
      toast.show('Profile updated and synced across your account.', 'success');
      onClose();
    } catch (err) {
      toast.show(friendlyError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="account-profile-dlg-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) onClose();
      }}
    >
      <form className="dialog-body" onSubmit={submit} noValidate>
        <div className="row between" style={{ marginBottom: '0.85rem' }}>
          <div>
            <h2 id="account-profile-dlg-title" style={{ margin: 0 }}>
              Account profile
            </h2>
            <p className="muted small" style={{ margin: '0.2rem 0 0' }}>
              Update your display name and profile picture. Changes sync immediately.
            </p>
          </div>
          <button
            type="button"
            className="btn ghost sm"
            aria-label="Close account profile dialog"
            disabled={saving}
            onClick={onClose}
          >
            <X size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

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

        {profile.role === 'student' && (
          <FormField label="Project role">
            {(p) => (
              <select {...p} value={projectRole} onChange={(e) => setProjectRole(e.target.value)}>
                {PROJECT_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            )}
          </FormField>
        )}

        <FormField label="Email">
          {(p) => <input {...p} type="email" value={profile.email} disabled />}
        </FormField>

        {profile.role === 'student' && <NotificationSettingsCard compact />}

        <div className="dialog-actions">
          <button type="button" className="btn ghost" disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={saving}>
            {saving ? 'Saving…' : 'Save profile'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
