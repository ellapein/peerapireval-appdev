import { Link } from 'react-router-dom';
import { FileSearch, Home } from 'lucide-react';
import EmptyState from '../components/EmptyState';

export default function NotFoundPage() {
  return (
    <div className="grid" style={{ marginTop: '2rem' }}>
      <EmptyState icon={<FileSearch size={22} strokeWidth={1.75} />}>
        <h1>Page not found</h1>
        <p>The page you are looking for does not exist.</p>
        <Link className="btn" to="/">
          <Home size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>Back to Landing Page</span>
        </Link>
      </EmptyState>
    </div>
  );
}
