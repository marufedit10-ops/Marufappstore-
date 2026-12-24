import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen bg-[#050507] text-[#F5F5F7] flex items-center justify-center p-6">
        <div className="glass-panel rounded-3xl max-w-md w-full p-8 text-center space-y-4">
          <AlertTriangle className="w-8 h-8 text-[#DFC27D] mx-auto" />
          <h1 className="text-xl font-semibold">Something went wrong</h1>
          <p className="text-xs text-[#A1A1AA] break-words">
            {this.state.message.startsWith('{')
              ? 'A database permission or connection issue interrupted this screen. Check your sign-in state and retry.'
              : this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="gold-button px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reload App</span>
          </button>
        </div>
      </div>
    );
  }
}
