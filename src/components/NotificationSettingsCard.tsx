import { useEffect, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { friendlyError } from '../services/authService';
import { updateNotificationPreference } from '../services/userService';
import { useToast } from './Toast';

export default function NotificationSettingsCard({ compact = false }) {
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();

  const initialEnabled = profile?.deadlineRemindersEnabled !== false;
  const [enabled, setEnabled] = useState(initialEnabled);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEnabled(profile?.deadlineRemindersEnabled !== false);
  }, [profile?.deadlineRemindersEnabled]);

  if (!profile || profile.role !== 'student') return null;

  const toggle = async () => {
    if (saving) return;
    const next = !enabled;
    setEnabled(next);
    setSaving(true);
    try {
      await updateNotificationPreference(profile.uid, next);
      await refreshProfile();
      toast.show(
        next
          ? 'Automated deadline email reminders enabled.'
          : 'Automated deadline email reminders turned off.',
        'success',
      );
    } catch (err) {
      setEnabled(!next);
      toast.show(friendlyError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const control = (
    <div className={`notif-row ${compact ? 'compact' : ''}`}>
      <div className="notif-copy">
        <div className="row" style={{ gap: '0.45rem' }}>
          {enabled ? (
            <Bell size={16} strokeWidth={1.75} className="muted" aria-hidden="true" />
          ) : (
            <BellOff size={16} strokeWidth={1.75} className="muted" aria-hidden="true" />
          )}
          <span id="deadline-notif-label" style={{ fontWeight: 600 }}>
            Evaluation deadline email reminders
          </span>
        </div>
        <p id="deadline-notif-desc" className="muted small" style={{ margin: '0.25rem 0 0' }}>
          {enabled
            ? `Email alerts will be sent to ${profile.email} when your team's evaluation period is closing soon and evaluations remain.`
            : 'Automated closing reminders are paused. You can still view live deadline countdowns on your dashboard.'}
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-labelledby="deadline-notif-label"
        aria-describedby="deadline-notif-desc"
        disabled={saving}
        onClick={() => void toggle()}
        className={`switch-btn ${enabled ? 'on' : 'off'}`}
      >
        <span className="switch-track" aria-hidden="true">
          <span className="switch-thumb" />
        </span>
        <span className="switch-state">{saving ? 'Saving…' : enabled ? 'On' : 'Off'}</span>
      </button>
    </div>
  );

  if (compact) {
    return (
      <div className="notif-compact-wrap">
        <div className="label" style={{ marginBottom: '0.4rem' }}>
          Notification settings
        </div>
        {control}
      </div>
    );
  }

  return (
    <section className="card card-enter" aria-labelledby="notification-settings-title" style={{ marginTop: '1.25rem' }}>
      <h2 id="notification-settings-title" className="row" style={{ gap: '0.45rem', marginBottom: '0.35rem' }}>
        <Bell size={18} strokeWidth={1.75} className="muted" aria-hidden="true" />
        <span>Notification settings</span>
      </h2>
      <p className="muted small" style={{ marginTop: 0, marginBottom: '0.85rem' }}>
        Control automated email alerts for upcoming Midterm and Final evaluation deadlines.
      </p>
      {control}
    </section>
  );
}
