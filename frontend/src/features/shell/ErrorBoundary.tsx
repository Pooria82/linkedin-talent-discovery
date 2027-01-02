import { Component, type ReactNode } from 'react';
import { House, RefreshCw } from 'lucide-react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="crash wrap">
        <img src="/favicon.svg" width="48" height="48" alt="Talent Explorer" />
        <div role="alert">
          <h1>We couldn’t open this workspace</h1>
          <p>Reload the page to try again, or return to the directory to start a new search.</p>
        </div>
        <div className="row">
          <button type="button" className="btn-primary" onClick={() => location.reload()}>
            <RefreshCw size={16} aria-hidden="true" />
            Try Reloading
          </button>
          <a href="/" className="btn-secondary">
            <House size={16} aria-hidden="true" />
            Return to Home
          </a>
        </div>
      </main>
    );
  }
}
