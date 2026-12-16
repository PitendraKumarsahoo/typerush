import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#080B12] text-slate-100 p-6">
          <div className="max-w-lg w-full border border-slate-800 bg-[#0F1522] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold tracking-tight text-white">
              Something went wrong
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              The application encountered an unexpected runtime issue. Your saved progress in the cloud remains intact.
            </p>
            <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3 text-xs font-mono text-red-300 break-words">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-orange-500 hover:bg-orange-400 text-slate-950 font-semibold text-sm rounded-lg transition-colors whitespace-nowrap"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
