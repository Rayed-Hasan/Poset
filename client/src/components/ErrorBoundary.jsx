// =============================================================================
// Global React Error Boundary
// client/src/components/ErrorBoundary.jsx
//
// Prevents white-screen crashes by catching render errors.
// Shows a recovery UI with a reload button.
// =============================================================================

import { Component } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("[ErrorBoundary] Caught error:", error, errorInfo);
    // TODO: Send to Sentry or your error reporting service
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-shell flex items-center justify-center p-8">
          <div className="max-w-md w-full text-center">
            <div className="w-16 h-16 bg-accent-red-bg rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
              <AlertCircle size={32} className="text-accent-red-text" />
            </div>

            <h1 className="text-[22px] font-bold text-text-primary tracking-tight mb-2 font-inter">
              Something went wrong
            </h1>

            <p className="text-[13px] text-text-muted leading-relaxed mb-8 max-w-[320px] mx-auto">
              An unexpected error occurred in the application. This has been
              logged and our team will investigate.
            </p>

            {import.meta.env.DEV && this.state.error && (
              <pre className="text-left text-[11px] text-accent-red-text bg-accent-red-bg/30 border border-accent-red-text/20 rounded-xl p-4 mb-6 overflow-auto max-h-[200px] font-mono">
                {this.state.error.toString()}
              </pre>
            )}

            <button
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-6 py-3 bg-text-primary text-shell text-[13px] font-bold rounded-xl hover:bg-[#2a2a2a] transition-all shadow-lg active:scale-[0.98]"
            >
              <RefreshCw size={16} />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
