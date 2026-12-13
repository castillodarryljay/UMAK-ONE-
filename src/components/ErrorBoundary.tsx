import React from 'react';
import { ArrowCounterClockwise, Warning } from '@phosphor-icons/react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('UMak One ErrorBoundary caught:', error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] flex items-center justify-center bg-slate-50 dark:bg-[#060E21] px-6 py-10">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0B1F4B]/90 border border-slate-200 dark:border-white/10 p-8 shadow-xl text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-[#FACC15]">
              <Warning className="h-7 w-7" weight="duotone" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              UMak One ran into a display error. Your saved favorites and student ID remain safely stored offline.
            </p>
            {this.state.errorMessage && (
              <p className="mt-3 rounded-xl bg-slate-100 dark:bg-black/30 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 font-mono break-words">
                {this.state.errorMessage}
              </p>
            )}
            <button
              type="button"
              onClick={this.handleReset}
              className="mt-6 inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white shadow-md hover:bg-[#1E40AF] active:scale-[0.97] transition"
            >
              <ArrowCounterClockwise className="h-4 w-4" weight="bold" aria-hidden="true" />
              Reload UMak One
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
