// =============================================================================
// AuthCallback.jsx - Handles OAuth redirect from Supabase
// =============================================================================

import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { useAuthStore } from "../../store/authStore";

export default function AuthCallback() {
  const navigate = useNavigate();
  const loadWorkspaces = useAuthStore((s) => s.loadWorkspaces);

  useEffect(() => {
    const handleCallback = async () => {
      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();

      if (error || !session) {
        navigate("/login?error=oauth_failed", { replace: true });
        return;
      }

      localStorage.setItem("token", session.access_token);
      await loadWorkspaces();

      const pendingIntent = sessionStorage.getItem("velora.checkout_intent");
      const pendingSource = sessionStorage.getItem("velora.signup_source");
      sessionStorage.removeItem("velora.checkout_intent");
      sessionStorage.removeItem("velora.signup_source");

      const workspaces = useAuthStore.getState().workspaces;
      if (workspaces.length === 0) {
        const quickSetupParams = new URLSearchParams(
          pendingIntent?.startsWith("?") ? pendingIntent.slice(1) : pendingIntent || ""
        );
        if (pendingSource) quickSetupParams.set("source", pendingSource);
        const quickSetupSearch = quickSetupParams.toString();
        navigate(`/quick-setup${quickSetupSearch ? `?${quickSetupSearch}` : ""}`, { replace: true });
      } else {
        if (pendingIntent) {
          const parsed = new URLSearchParams(pendingIntent.startsWith("?") ? pendingIntent.slice(1) : pendingIntent);
          const plan = parsed.get("plan") || "starter";
          const billing = parsed.get("billing") === "annual" ? "annual" : "monthly";
          const autostart = parsed.get("autostart") === "1" ? "1" : "0";

          navigate(
            `/dashboard/billing?upgrade=${encodeURIComponent(plan)}&billing=${encodeURIComponent(billing)}&autostart=${autostart}`,
            { replace: true }
          );
          return;
        }

        navigate("/dashboard", { replace: true });
      }
    };

    handleCallback();
  }, [navigate, loadWorkspaces]);

  return (
    <div className="min-h-screen bg-shell flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-2 border-text-primary border-t-transparent rounded-full animate-spin" />
        <span className="text-[13px] font-bold text-text-muted uppercase tracking-widest">
          Signing you in...
        </span>
      </div>
    </div>
  );
}
