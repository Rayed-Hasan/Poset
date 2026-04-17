// =============================================================================
// Global React Error Boundary
// client/src/components/ErrorBoundary.jsx
//
// Prevents white-screen crashes by catching render errors.
// Shows a recovery UI with a reload button.
// =============================================================================

import { Component } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

const CHUNK_RETRY_KEY = "velora.chunk-retry-once";

function isRecoverableChunkError(error) {
  const message = String(error?.message || "").toLowerCase();
  return (
    message.includes("chunkloaderror") ||
    message.includes("loading chunk") ||
    message.includes("failed to fetch dynamically imported module")
  );
}

function reportClientCrash(error, errorInfo) {
  const payload = {
    message: error?.message || "Unknown React render error",
    stack: error?.stack || null,
    componentStack: errorInfo?.componentStack || null,
    url: window.location.href,
    userAgent: window.navigator.userAgent,
    timestamp: new Date().toISOString(),
  };

  try {
    if (window.navigator.sendBeacon) {
      const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
      window.navigator.sendBeacon("/api/v1/client-errors", blob);
      return;
    }

    fetch("/api/v1/client-errors", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Intentionally ignore telemetry send failures so crash UI still renders.
  }
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  componentDidMount() {
    sessionStorage.removeItem(CHUNK_RETRY_KEY);
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("[ErrorBoundary] Caught error:", error, errorInfo);

    if (isRecoverableChunkError(error)) {
      const hasRetried = sessionStorage.getItem(CHUNK_RETRY_KEY) === "1";
      if (!hasRetried) {
        sessionStorage.setItem(CHUNK_RETRY_KEY, "1");
        window.location.reload();
        return;
      }
    }

    reportClientCrash(error, errorInfo);
  }

  handleReload = () => {
    sessionStorage.removeItem(CHUNK_RETRY_KEY);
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
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
