import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  variant?: 'root' | 'route';
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(
      `Application ErrorBoundary (${this.props.variant || 'root'}):`,
      error.name,
      error.message,
      info.componentStack,
    );
  }

  private handleRetry = () => {
    this.setState({ hasError: false, message: '' });
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, message: '' });
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    const isRoute = this.props.variant === 'route';
    const safeMessage = this.state.message.startsWith('{')
      ? 'A database permission or connection issue interrupted this screen. Check your sign-in state and retry.'
      : this.state.message;

    return (
      <div
        className={
          isRoute
            ? 'max-w-lg mx-auto px-4 py-14 flex items-center justify-center'
            : 'min-h-screen bg-[#070709] text-[#F5F5F7] flex items-center justify-center p-6'
        }
      >
        <div className="glass-panel rounded-3xl max-w-md w-full p-8 text-center space-y-4">
          <AlertTriangle className="w-8 h-8 text-[#DFC27D] mx-auto" />
          <h1 className="text-xl font-semibold text-[#F7F7FA]">
            {isRoute ? 'This page could not load' : 'Something went wrong'}
          </h1>
          <p className="text-xs text-[#A8A8B3] break-words leading-relaxed">{safeMessage}</p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={isRoute ? this.handleRetry : () => window.location.reload()}
              className="gold-button px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isRoute ? 'Retry' : 'Reload App'}</span>
            </button>
            {isRoute && (
              <button
                type="button"
                onClick={this.handleGoHome}
                className="glass-subtle px-5 py-2.5 rounded-xl text-xs font-semibold text-[#F7F7FA] hover:border-[#F4CF6A]/45 transition-colors inline-flex items-center gap-2"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Home</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
