import { Component, type ErrorInfo, type ReactNode } from 'react';
import { getFriendlyErrorMessage } from '../lib/firebase';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: getFriendlyErrorMessage(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application error:', error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF9F7] px-6 py-12">
          <div className="w-full max-w-md border border-[#E5E4DF] bg-white p-8">
            <h1 className="font-display text-2xl font-semibold text-[#18181B]">
              Something interrupted your ledger
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#52525B]">
              {this.state.message || 'Please reload the page to restore your connection.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 bg-[#1C1917] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#292524] whitespace-nowrap"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
