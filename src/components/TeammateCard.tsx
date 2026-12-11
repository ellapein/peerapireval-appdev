import { Link } from 'react-router-dom';
import { CheckCircle2, ClipboardCheck, Clock, FilePenLine } from 'lucide-react';
import Avatar from './Avatar';
import Badge from './Badge';

export default function TeammateCard({ mate, evaluation, term }) {
  return (
    <article className="card mate">
      <div className="mate-top">
        <Avatar name={mate.name} photoUrl={mate.photoUrl} size="lg" />
        <div style={{ minWidth: 0 }}>
          <h3 style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{mate.name}</h3>
          <span className="muted small">{mate.projectRole}</span>
        </div>
      </div>

      <div>
        {evaluation ? (
          <Badge tone="done">
            <CheckCircle2 size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>Submitted {evaluation.updatedAt?.toLocaleDateString() ?? ''}</span>
          </Badge>
        ) : (
          <Badge tone="todo">
            <Clock size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>Not yet evaluated</span>
          </Badge>
        )}
      </div>

      <div className="actions">
        <Link className={`btn ${evaluation ? 'secondary' : ''} sm`} to={`/evaluate/${mate.uid}?term=${term}`}>
          {evaluation ? (
            <>
              <FilePenLine size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Edit evaluation</span>
            </>
          ) : (
            <>
              <ClipboardCheck size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Evaluate</span>
            </>
          )}
        </Link>
      </div>
    </article>
  );
}
