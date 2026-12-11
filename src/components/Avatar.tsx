import { useState } from 'react';

const COLORS = ['#4f46e5', '#0d9488', '#d97706', '#db2777', '#2563eb', '#7c3aed', '#059669', '#810504'];

const initials = (name) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

const colorFor = (name) => COLORS[[...name].reduce((n, ch) => n + ch.charCodeAt(0), 0) % COLORS.length];

export default function Avatar({ name, photoUrl, size }: { name: string; photoUrl?: string | null; size?: string }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(photoUrl && failedSrc !== photoUrl);

  return (
    <span
      className={`avatar ${size ?? ''}`}
      style={{ background: showImage ? 'var(--surface-2)' : colorFor(name) }}
      aria-hidden="true"
    >
      {showImage ? (
        <img
          key={photoUrl}
          src={photoUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="avatar-img"
          onError={() => setFailedSrc(photoUrl ?? null)}
        />
      ) : (
        initials(name) || '?'
      )}
    </span>
  );
}
