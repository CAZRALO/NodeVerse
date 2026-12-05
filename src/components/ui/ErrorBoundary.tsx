import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useI18n } from '../../i18n/translations';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  onResetTo2D?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

function ErrorFallbackView({
  fallbackTitle,
  errorMessage,
  onRetry,
  onResetTo2D,
}: {
  fallbackTitle?: string;
  errorMessage: string;
  onRetry: () => void;
  onResetTo2D?: () => void;
}): React.ReactElement {
  const t = useI18n();

  return (
    <div
      role="alert"
      className="flex h-full w-full flex-col items-center justify-center bg-[var(--nv-canvas)] p-6 text-center"
    >
      <div className="max-w-md rounded-2xl border border-rose-500/40 bg-[var(--nv-surface)] p-6 shadow-2xl">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-rose-500/15 text-rose-500">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="font-mono-heading text-sm font-semibold text-[var(--nv-text)]">
          {fallbackTitle ?? t.errorBoundary.fallbackTitle}
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[var(--nv-text-muted)]">
          {errorMessage || t.errorBoundary.unexpectedError}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {t.errorBoundary.retry}
          </button>
          {onResetTo2D && (
            <button
              type="button"
              onClick={() => {
                onRetry();
                onResetTo2D();
              }}
              className="rounded-xl border border-[var(--nv-border)] bg-[var(--nv-muted)] px-3.5 py-2 text-xs font-medium text-[var(--nv-text)] hover:bg-[var(--nv-hover)]"
            >
              {t.errorBoundary.backTo2d}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || '',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[NodeVerse ErrorBoundary]', error, info.componentStack);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <ErrorFallbackView
        fallbackTitle={this.props.fallbackTitle}
        errorMessage={this.state.errorMessage}
        onRetry={this.handleRetry}
        onResetTo2D={this.props.onResetTo2D}
      />
    );
  }
}
