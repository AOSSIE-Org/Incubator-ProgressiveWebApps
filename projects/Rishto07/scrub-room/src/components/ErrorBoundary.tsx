import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  label: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Isolates panel/worker/WASM runtime failures so the rest of ScrubRoom stays usable.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Log error type only — never log transcript/user content.
    void error;
    void info;
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        role="alert"
        className="m-4 flex flex-col items-center justify-center rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-6 text-center text-xs text-[var(--danger)]"
      >
        <AlertTriangle className="mb-2 h-6 w-6" aria-hidden="true" />
        <p className="font-semibold">{this.props.label} encountered an error</p>
        <p className="mt-1 max-w-md text-[11px] opacity-90">{this.state.message}</p>
        <button
          type="button"
          onClick={this.handleRetry}
          className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-[var(--danger)]/40 bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-muted)]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }
}
