import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

export default class ErrorBoundary extends Component<{ children?: ReactNode }, { error: Error | null }> {
  constructor(props: { children?: ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught application error:', error, info);
  }

  render() {
    if (this.state.error) {
      let detail = this.state.error.message;
      if (detail.startsWith('{') && detail.includes('operationType')) {
        try {
          const parsed = JSON.parse(detail);
          detail = parsed.error
            ? `Database access error${parsed.path ? ` (${parsed.path})` : ''}: ${parsed.error}`
            : detail;
        } catch {
          // keep original message
        }
      }
      return (
        <main className="app-main">
          <div className="container" style={{ maxWidth: 640 }}>
            <section className="card">
              <div className="row" style={{ marginBottom: '0.75rem' }}>
                <AlertTriangle size={22} aria-hidden="true" style={{ color: 'var(--danger)' }} />
                <h1 style={{ margin: 0, fontSize: '1.3rem' }}>Something went wrong</h1>
              </div>
              <p className="muted">{detail || 'An unexpected error occurred while loading this view.'}</p>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  this.setState({ error: null });
                  window.location.assign('/');
                }}
              >
                Return to home
              </button>
            </section>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
