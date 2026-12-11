import { Loader2 } from 'lucide-react';

export default function Spinner({ label = 'Loading…' }) {
  return (
    <div className="empty card-enter" role="status" aria-live="polite">
      <div className="empty-icon" aria-hidden="true">
        <Loader2 size={22} className="spin" />
      </div>
      <div className="small muted">{label}</div>
    </div>
  );
}
