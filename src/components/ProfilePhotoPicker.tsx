import { useId, useRef, useState } from 'react';
import { Camera, Loader2, Trash2 } from 'lucide-react';
import { processAvatarFile } from '../lib/avatarImage';
import Avatar from './Avatar';

export default function ProfilePhotoPicker({ name, photoUrl, onChange, disabled = false }) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setProcessing(true);
    try {
      const processed = await processAvatarFile(file);
      onChange(processed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="field">
      <label htmlFor={inputId}>Profile picture</label>
      <div className="profile-photo-picker">
        <Avatar name={name || 'User'} photoUrl={photoUrl} size="lg" />
        <div className="profile-photo-actions">
          <div className="row" style={{ gap: '0.5rem' }}>
            <input
              ref={inputRef}
              id={inputId}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              disabled={disabled || processing}
              onChange={handleFile}
            />
            <button
              type="button"
              className="btn secondary sm"
              disabled={disabled || processing}
              onClick={() => inputRef.current?.click()}
            >
              {processing ? (
                <Loader2 size={14} strokeWidth={1.75} className="spin" aria-hidden="true" />
              ) : (
                <Camera size={14} strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{processing ? 'Processing…' : photoUrl ? 'Change photo' : 'Upload photo'}</span>
            </button>
            {photoUrl && (
              <button
                type="button"
                className="btn ghost sm"
                disabled={disabled || processing}
                onClick={() => {
                  setError('');
                  onChange(null);
                }}
              >
                <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Remove</span>
              </button>
            )}
          </div>
          <span className="hint">JPG, PNG, or WebP · automatically cropped &amp; synced</span>
        </div>
      </div>
      {error && (
        <div className="error-msg" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
